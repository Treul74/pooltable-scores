import React, { createContext, useCallback, useContext, useMemo } from 'react';

import { useAppData } from '@/contexts/AppDataContext';
import { playersWithGames } from '@/engine/players';
import {
  settleProfileBalance,
  type FinalStandingEntry,
  type PlayerProfile,
  type VictoryMethod,
} from '@/engine/history';
import type { TurnLogEntry } from '@/engine/numericalRotation/types';
import type { ArchiveMatchEntry } from '@/storage/types';

export type { FinalStandingEntry, PlayerProfile, VictoryMethod };

/** A finished match as the History screens show it. */
export interface MatchArchive {
  matchId: string;
  timestamp: number;
  winnerId: string;
  victoryMethod: VictoryMethod;
  ballRange: { start: number; end: number };
  finalStandings: FinalStandingEntry[];
  fullLogs: TurnLogEntry[];
}

function toMatchArchive(entry: ArchiveMatchEntry): MatchArchive {
  return {
    matchId: entry.matchId,
    timestamp: entry.timestamp,
    winnerId: entry.winnerId,
    victoryMethod: entry.victoryMethod,
    ballRange: entry.ballRange,
    finalStandings: entry.finalStandings,
    fullLogs: entry.logs,
  };
}

interface HistoryContextType {
  matches: MatchArchive[];
  playerProfiles: PlayerProfile[];
  lifetimeMatches: number;
  /** Total tokens owed by players with a negative balance. */
  outstandingBalance: number;
  dominantPlayer: PlayerProfile | null;
  /** Remove a match from History and take it back out of the players' stats. */
  deleteMatch: (matchId: string) => void;
  /** Mark a player's balance as paid (back to 0). */
  settleBalance: (profileId: string) => void;
}

const HistoryContext = createContext<HistoryContextType | null>(null);

/** Read-only views of the match archive, plus the few History actions. Data lives in AppDataContext. */
export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const { matchArchive, playerProfiles: allPlayers, removeArchivedMatch, setPlayerProfiles } = useAppData();
  // History only shows players with saved games; new players live in the player list.
  const playerProfiles = useMemo(() => playersWithGames(allPlayers), [allPlayers]);

  const matches = useMemo(() => matchArchive.map(toMatchArchive), [matchArchive]);

  const deleteMatch = useCallback(
    (matchId: string) => void removeArchivedMatch(matchId),
    [removeArchivedMatch],
  );

  const settleBalance = useCallback(
    (profileId: string) => void setPlayerProfiles(settleProfileBalance(allPlayers, profileId)),
    [allPlayers, setPlayerProfiles],
  );

  const outstandingBalance = useMemo(
    () => playerProfiles.reduce((sum, p) => sum + (p.tokenBalance < 0 ? -p.tokenBalance : 0), 0),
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
      lifetimeMatches: matches.length,
      outstandingBalance,
      dominantPlayer,
      deleteMatch,
      settleBalance,
    }),
    [matches, playerProfiles, outstandingBalance, dominantPlayer, deleteMatch, settleBalance],
  );

  return <HistoryContext.Provider value={value}>{children}</HistoryContext.Provider>;
}

export function useHistory(): HistoryContextType {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error('useHistory must be used within HistoryProvider');
  return ctx;
}
