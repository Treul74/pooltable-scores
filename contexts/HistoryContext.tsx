import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as KVStore from 'expo-sqlite/kv-store';
import type { Player, TurnLogEntry } from '@/engine/numericalRotation/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export type VictoryMethod = 'Final Clearance' | 'Last Standing' | 'Math Proof';

export interface PlayerProfile {
  id: string;
  name: string;
  lifetimeWins: number;
  lifetimePoints: number;
  totalGamesPlayed: number;
  tokenBalance: number;
  totalRaces: number;
}

export interface FinalStandingEntry {
  playerId: string;
  name: string;
  finalScore: number;
  racesCommitted: number;
  finalRank: number;
}

export interface MatchArchive {
  matchId: string;
  timestamp: number;
  winnerId: string;
  victoryMethod: VictoryMethod;
  ballRange: { start: number; end: number };
  finalStandings: FinalStandingEntry[];
  fullLogs: TurnLogEntry[];
}

export interface ArchiveMatchInput {
  winnerId: string;
  victoryMethod: VictoryMethod;
  ballRange: { start: number; end: number };
  players: Player[];
  logs: TurnLogEntry[];
}

// ─── Storage ──────────────────────────────────────────────────────────────────

const MATCHES_KEY = 'history_matches_v1';
const PROFILES_KEY = 'history_profiles_v1';

async function saveMatchesAsync(matches: MatchArchive[]): Promise<void> {
  try {
    await KVStore.setItem(MATCHES_KEY, JSON.stringify(matches));
  } catch (e) {
    console.error('[History] save matches error:', e);
  }
}

async function saveProfilesAsync(profiles: PlayerProfile[]): Promise<void> {
  try {
    await KVStore.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch (e) {
    console.error('[History] save profiles error:', e);
  }
}

// ─── Computation ──────────────────────────────────────────────────────────────

function buildProfilesFromMatches(matches: MatchArchive[]): PlayerProfile[] {
  const map = new Map<string, PlayerProfile>();

  for (const match of matches) {
    for (const s of match.finalStandings) {
      if (!map.has(s.playerId)) {
        map.set(s.playerId, {
          id: s.playerId,
          name: s.name,
          lifetimeWins: 0,
          lifetimePoints: 0,
          totalGamesPlayed: 0,
          tokenBalance: 0,
          totalRaces: 0,
        });
      }
    }
  }

  const chronological = [...matches].sort((a, b) => a.timestamp - b.timestamp);
  for (const match of chronological) {
    for (const s of match.finalStandings) {
      const p = map.get(s.playerId)!;
      p.totalGamesPlayed += 1;
      p.lifetimePoints += s.finalScore;
      p.totalRaces += s.racesCommitted;
      if (s.playerId === match.winnerId) {
        p.lifetimeWins += 1;
        p.tokenBalance += 1;
      } else {
        p.tokenBalance -= 1;
      }
    }
  }

  return Array.from(map.values());
}

function generateMatchId(): string {
  return `match-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ─── Initial State ────────────────────────────────────────────────────────────

interface HistoryState {
  matches: MatchArchive[];
  playerProfiles: PlayerProfile[];
}

function loadInitialState(): HistoryState {
  let matches: MatchArchive[] = [];
  let profiles: PlayerProfile[] | null = null;

  try {
    const raw = KVStore.getItemSync(MATCHES_KEY);
    if (raw) matches = JSON.parse(raw) as MatchArchive[];
  } catch {}

  try {
    const raw = KVStore.getItemSync(PROFILES_KEY);
    if (raw) profiles = JSON.parse(raw) as PlayerProfile[];
  } catch {}

  return {
    matches,
    playerProfiles: profiles ?? buildProfilesFromMatches(matches),
  };
}

// ─── Context ──────────────────────────────────────────────────────────────────

interface HistoryContextType {
  matches: MatchArchive[];
  playerProfiles: PlayerProfile[];
  lifetimeMatches: number;
  outstandingBalance: number;
  dominantPlayer: PlayerProfile | null;
  archiveMatch: (input: ArchiveMatchInput) => void;
  deleteMatch: (matchId: string) => void;
  settleBalance: (playerId: string) => void;
}

const HistoryContext = createContext<HistoryContextType | null>(null);

export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const [{ matches, playerProfiles }, setState] = useState<HistoryState>(loadInitialState);

  const archiveMatch = useCallback((input: ArchiveMatchInput) => {
    const sorted = [...input.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.racesCommitted !== b.racesCommitted) return a.racesCommitted - b.racesCommitted;
      return a.originalIndex - b.originalIndex;
    });

    const finalStandings: FinalStandingEntry[] = sorted.map((p, idx) => ({
      playerId: p.id,
      name: p.name,
      finalScore: p.score,
      racesCommitted: p.racesCommitted,
      finalRank: idx + 1,
    }));

    const archive: MatchArchive = {
      matchId: generateMatchId(),
      timestamp: Date.now(),
      winnerId: input.winnerId,
      victoryMethod: input.victoryMethod,
      ballRange: input.ballRange,
      finalStandings,
      fullLogs: input.logs,
    };

    setState((prev) => {
      const nextMatches = [...prev.matches, archive];
      const nextProfiles = buildProfilesFromMatches(nextMatches);
      saveMatchesAsync(nextMatches);
      saveProfilesAsync(nextProfiles);
      return { matches: nextMatches, playerProfiles: nextProfiles };
    });
  }, []);

  const deleteMatch = useCallback((matchId: string) => {
    setState((prev) => {
      const nextMatches = prev.matches.filter((m) => m.matchId !== matchId);
      const nextProfiles = buildProfilesFromMatches(nextMatches);
      saveMatchesAsync(nextMatches);
      saveProfilesAsync(nextProfiles);
      return { matches: nextMatches, playerProfiles: nextProfiles };
    });
  }, []);

  const settleBalance = useCallback((playerId: string) => {
    setState((prev) => {
      const nextProfiles = prev.playerProfiles.map((p) =>
        p.id === playerId ? { ...p, tokenBalance: 0 } : p,
      );
      saveProfilesAsync(nextProfiles);
      return { ...prev, playerProfiles: nextProfiles };
    });
  }, []);

  const lifetimeMatches = useMemo(() => matches.length, [matches]);

  const outstandingBalance = useMemo(
    () =>
      playerProfiles.reduce(
        (sum, p) => sum + (p.tokenBalance < 0 ? Math.abs(p.tokenBalance) : 0),
        0,
      ),
    [playerProfiles],
  );

  const dominantPlayer = useMemo((): PlayerProfile | null => {
    if (playerProfiles.length === 0) return null;
    return [...playerProfiles].sort((a, b) => {
      if (b.lifetimeWins !== a.lifetimeWins) return b.lifetimeWins - a.lifetimeWins;
      if (b.lifetimePoints !== a.lifetimePoints) return b.lifetimePoints - a.lifetimePoints;
      return a.totalRaces - b.totalRaces;
    })[0];
  }, [playerProfiles]);

  const value = useMemo<HistoryContextType>(
    () => ({
      matches,
      playerProfiles,
      lifetimeMatches,
      outstandingBalance,
      dominantPlayer,
      archiveMatch,
      deleteMatch,
      settleBalance,
    }),
    [
      matches,
      playerProfiles,
      lifetimeMatches,
      outstandingBalance,
      dominantPlayer,
      archiveMatch,
      deleteMatch,
      settleBalance,
    ],
  );

  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useHistory(): HistoryContextType {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistory must be used within HistoryProvider');
  return ctx;
}
