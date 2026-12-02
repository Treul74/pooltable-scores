/**
 * Match history rules: turning a finished game into an archive entry, and
 * keeping each player's lifetime stats and token balance.
 *
 * Pure functions only (no React, no storage), so they can be unit tested and
 * shared by every screen. Players are identified across games by the permanent
 * id from the saved player list (see players.ts), so renaming keeps their stats.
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

/** One saved player: their identity and lifetime stats. */
export interface PlayerProfile {
  /** Permanent id. Games store it in finalStandings[].playerId. */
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

/** Name comparison key: "  Alice " and "alice" are the same name. */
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

/** A player with no games yet. */
export function createProfile(id: string, name: string): PlayerProfile {
  return {
    id,
    name: name.trim().replace(/s+/g, ' '),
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
 * keeps settled balances settled. Players stay in the list when their last
 * game is removed; the player list screen can delete them.
 */
export function applyMatchToProfiles(
  profiles: PlayerProfile[],
  match: Pick<ArchivedMatchResult, 'winnerId' | 'finalStandings'>,
  direction: 1 | -1 = 1,
): PlayerProfile[] {
  const byId = new Map(profiles.map((p) => [p.id, { ...p }]));
  for (const s of match.finalStandings) {
    const existing = byId.get(s.playerId);
    if (!existing && direction === -1) continue; // nothing to take back
    const p = existing ?? createProfile(s.playerId, s.name);
    const won = s.playerId === match.winnerId;
    p.totalGamesPlayed += direction;
    p.lifetimePoints += direction * s.finalScore;
    p.totalRaces += direction * s.racesCommitted;
    p.lifetimeWins += direction * (won ? 1 : 0);
    p.tokenBalance += direction * (won ? 1 : -1);
    byId.set(p.id, p);
  }
  return [...byId.values()];
}

/**
 * Compute profiles from scratch (no settlements). Used when no saved profiles
 * exist. The archive must already refer to player ids (see linkLegacyData).
 */
export function buildProfilesFromArchive(matches: ArchivedMatchResult[]): PlayerProfile[] {
  return [...matches]
    .sort((a, b) => a.timestamp - b.timestamp)
    .reduce<PlayerProfile[]>((profiles, m) => applyMatchToProfiles(profiles, m, 1), []);
}

export function settleProfileBalance(profiles: PlayerProfile[], profileId: string): PlayerProfile[] {
  return profiles.map((p) => (p.id === profileId ? { ...p, tokenBalance: 0 } : p));
}
