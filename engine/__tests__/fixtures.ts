import type { ArchivedMatchResult } from '../history';
import type { IntentLogEntry, MatchSetup, Outcome } from '../numericalRotation/types';

/** A setup with the given players (ids p0, p1, ...) and ball range. */
export function makeSetup(names: string[], startBall = 1, endBall = 3): MatchSetup {
  return {
    startBall,
    endBall,
    players: names.map((name, i) => ({ id: `p${i}`, name, originalIndex: i })),
  };
}

let clock = 1_000;

/** A log entry; timestamps increase so entries replay in the order they are created. */
export function intent(
  outcome: Outcome,
  resolvedBall: number,
  extra: Partial<IntentLogEntry> = {},
): IntentLogEntry {
  clock += 1;
  return {
    id: `i${clock}`,
    timestamp: clock,
    targetBall: resolvedBall,
    resolvedBall,
    outcome,
    value: outcome === 'NEXT' ? 0 : resolvedBall,
    wasEdited: false,
    ...extra,
  };
}

/** An archived game between saved players (id = "id-" + name); the first one wins. */
export function game(matchId: string, names: string[], timestamp = 1): ArchivedMatchResult {
  return {
    matchId,
    timestamp,
    winnerId: `id-${names[0]}`,
    victoryMethod: 'Final Clearance',
    ballRange: { start: 1, end: 3 },
    finalStandings: names.map((name, i) => ({
      playerId: `id-${name}`,
      name,
      finalScore: 10 - i,
      racesCommitted: i,
      finalRank: i + 1,
    })),
    logs: [],
  };
}
