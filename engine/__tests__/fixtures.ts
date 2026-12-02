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
