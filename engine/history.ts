/**
 * Match history rules: turning a finished game into an archive entry, and
 * keeping each player's lifetime stats and token balance.
 *
 * Pure functions only (no React, no storage), so they can be unit tested and
 * shared by every screen. Players are identified across games by their name
 * (case- and space-insensitive), because each new game gives players new ids.
 */
import { getSortedStandings } from './numericalRotation/replayLogs';
import type { MatchSetup, MatchState, TurnLogEntry } from './numericalRotation/types';

export type VictoryMethod = 'Final Clearance' | 'Last Standing' | 'Math Proof';

export interface FinalStandingEntry {
  playerId: string;
  name: string;
  finalScore: number;
  racesCommitted: number;
  finalRank: number;
}

export interface PlayerProfile {
  /** Stable across games: see playerKey(). */
  id: string;
  name: string;
  lifetimeWins: number;
  lifetimePoints: number;
  totalGamesPlayed: number;
  /** +1 per win, -1 per loss. Reset to 0 when the player settles up. */
  tokenBalance: number;
  totalRaces: number;
}

/** The parts of an archived match these rules need. */
export interface ArchivedMatchResult {
  matchId: string;
  timestamp: number;
  winnerId: string;
  victoryMethod: VictoryMethod;
  ballRange: { start: number; end: number };
  finalStandings: FinalStandingEntry[];
  logs: TurnLogEntry[];
}

/** Identity of a player across games: "  Alice " and "alice" are the same player. */
export function playerKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function deriveVictoryMethod(match: Pick<MatchState, 'remainingBalls' | 'players'>): VictoryMethod {
  if (match.remainingBalls.length === 0) return 'Final Clearance';
  const eliminated = match.players.filter((p) => p.isEliminated).length;
  const standing = match.players.length - eliminated;
  if (standing <= 1 && eliminated > 0) return 'Math Proof';
  return 'Last Standing';
}

/** Build the archive record for a finished game. Returns null if it isn't finished. */
export function buildArchivedMatch(
  matchId: string,
  setup: MatchSetup,
  match: MatchState,
  timestamp: number = Date.now(),
): ArchivedMatchResult | null {
  if (!match.isGameOver || !match.winnerId) return null;
  return {
    matchId,
    timestamp,
    winnerId: match.winnerId,
    victoryMethod: deriveVictoryMethod(match),
    ballRange: { start: setup.startBall, end: setup.endBall },
    finalStandings: getSortedStandings(match.players).map((p, idx) => ({
      playerId: p.id,
      name: p.name,
      finalScore: p.score,
      racesCommitted: p.racesCommitted,
      finalRank: idx + 1,
    })),
    logs: match.logs.map((l) => ({ ...l })),
  };
}

function emptyProfile(name: string): PlayerProfile {
  return {
    id: playerKey(name),
    name: name.trim(),
    lifetimeWins: 0,
    lifetimePoints: 0,
    totalGamesPlayed: 0,
    tokenBalance: 0,
    totalRaces: 0,
  };
}

/**
 * Add (direction 1) or remove (direction -1) one match's effect on the profiles.
 * Applying changes this way, instead of recomputing from the whole archive,
 * keeps settled balances settled.
 */
export function applyMatchToProfiles(
  profiles: PlayerProfile[],
  match: Pick<ArchivedMatchResult, 'winnerId' | 'finalStandings'>,
  direction: 1 | -1 = 1,
): PlayerProfile[] {
  const byKey = new Map(profiles.map((p) => [p.id, { ...p }]));
  for (const s of match.finalStandings) {
    const key = playerKey(s.name);
    const p = byKey.get(key) ?? emptyProfile(s.name);
    const won = s.playerId === match.winnerId;
    p.name = s.name.trim() || p.name;
    p.totalGamesPlayed += direction;
    p.lifetimePoints += direction * s.finalScore;
    p.totalRaces += direction * s.racesCommitted;
    p.lifetimeWins += direction * (won ? 1 : 0);
    p.tokenBalance += direction * (won ? 1 : -1);
    if (p.totalGamesPlayed <= 0) byKey.delete(key); // no games left: drop the profile
    else byKey.set(key, p);
  }
  return [...byKey.values()];
}

/** Compute profiles from scratch (no settlements). Used when no saved profiles exist. */
export function buildProfilesFromArchive(matches: ArchivedMatchResult[]): PlayerProfile[] {
  return [...matches]
    .sort((a, b) => a.timestamp - b.timestamp)
    .reduce<PlayerProfile[]>((profiles, m) => applyMatchToProfiles(profiles, m, 1), []);
}

/**
 * Older app versions keyed profiles by a per-game player id, so one person could
 * have several profiles. Merge them by name, keeping their stats and balances.
 */
export function mergeProfilesByName(profiles: PlayerProfile[]): PlayerProfile[] {
  const byKey = new Map<string, PlayerProfile>();
  for (const p of profiles) {
    const key = playerKey(p.name);
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { ...p, id: key, name: p.name.trim() });
      continue;
    }
    byKey.set(key, {
      ...prev,
      lifetimeWins: prev.lifetimeWins + p.lifetimeWins,
      lifetimePoints: prev.lifetimePoints + p.lifetimePoints,
      totalGamesPlayed: prev.totalGamesPlayed + p.totalGamesPlayed,
      tokenBalance: prev.tokenBalance + p.tokenBalance,
      totalRaces: prev.totalRaces + p.totalRaces,
    });
  }
  return [...byKey.values()];
}

export function settleProfileBalance(profiles: PlayerProfile[], profileId: string): PlayerProfile[] {
  return profiles.map((p) => (p.id === profileId ? { ...p, tokenBalance: 0 } : p));
}
