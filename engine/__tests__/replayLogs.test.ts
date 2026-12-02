import { describe, expect, it } from '@jest/globals';

import { getSortedStandings, replayLogs, validateIntentLog } from '../numericalRotation/replayLogs';
import { intent, makeSetup } from './fixtures';

describe('replayLogs: scoring rules', () => {
  it('starts with every ball on the table and the lowest ball as target', () => {
    const m = replayLogs(makeSetup(['Ann', 'Ben'], 1, 3), []);
    expect(m.remainingBalls).toEqual([1, 2, 3]);
    expect(m.activeBall).toBe(1);
    expect(m.currentPlayerIndex).toBe(0);
    expect(m.isGameOver).toBe(false);
  });

  it('POINT adds the ball value, removes the ball and keeps the turn', () => {
    const m = replayLogs(makeSetup(['Ann', 'Ben']), [intent('POINT', 1)]);
    expect(m.players[0].score).toBe(1);
    expect(m.remainingBalls).toEqual([2, 3]);
    expect(m.activeBall).toBe(2);
    expect(m.currentPlayerIndex).toBe(0);
  });

  it('NO_POINT removes the ball without scoring and passes the turn', () => {
    const m = replayLogs(makeSetup(['Ann', 'Ben']), [intent('NO_POINT', 1)]);
    expect(m.players[0].score).toBe(0);
    expect(m.remainingBalls).toEqual([2, 3]);
    expect(m.currentPlayerIndex).toBe(1);
  });

  it('RACE subtracts the ball value, counts a race, keeps the ball and passes the turn', () => {
    const m = replayLogs(makeSetup(['Ann', 'Ben']), [intent('RACE', 2)]);
    expect(m.players[0].score).toBe(-2);
    expect(m.players[0].racesCommitted).toBe(1);
    expect(m.remainingBalls).toEqual([1, 2, 3]);
    expect(m.currentPlayerIndex).toBe(1);
  });

  it('ends with a final clearance and picks the highest score', () => {
    const m = replayLogs(makeSetup(['Ann', 'Ben']), [
      intent('POINT', 1), // Ann 1
      intent('NO_POINT', 2), // turn -> Ben
      intent('POINT', 3), // Ben 3
    ]);
    expect(m.isGameOver).toBe(true);
    expect(m.remainingBalls).toEqual([]);
    expect(m.winnerId).toBe('p1');
  });

  it('ends early when a player can no longer catch up (math proof)', () => {
    const m = replayLogs(makeSetup(['Ann', 'Ben'], 1, 4), [
      intent('POINT', 4), // Ann 4, left 1+2+3 = 6
      intent('POINT', 3), // Ann 7, left 1+2 = 3: Ben can reach 3 at most
    ]);
    expect(m.players[1].isEliminated).toBe(true);
    expect(m.isGameOver).toBe(true);
    expect(m.winnerId).toBe('p0');
  });

  it('honours a manual player override for that turn', () => {
    const m = replayLogs(makeSetup(['Ann', 'Ben', 'Cal']), [intent('POINT', 1, { playerIndexOverride: 2 })]);
    expect(m.players[2].score).toBe(1);
    expect(m.logs[0].playerName).toBe('Cal');
  });

  it('replays entries in timestamp order, whatever order they are stored in', () => {
    const a = intent('POINT', 1);
    const b = intent('NO_POINT', 2);
    const m = replayLogs(makeSetup(['Ann', 'Ben']), [b, a]);
    expect(m.logs.map((l) => l.id)).toEqual([a.id, b.id]);
    expect(m.players[0].score).toBe(1);
  });
});

describe('getSortedStandings', () => {
  it('ranks by score, then fewer races, then original order', () => {
    const base = { score: 5, racesCommitted: 0, isEliminated: false };
    const sorted = getSortedStandings([
      { ...base, id: 'a', name: 'A', originalIndex: 0, racesCommitted: 1 },
      { ...base, id: 'b', name: 'B', originalIndex: 1 },
      { ...base, id: 'c', name: 'C', originalIndex: 2, score: 9 },
      { ...base, id: 'd', name: 'D', originalIndex: 3 },
    ]);
    expect(sorted.map((p) => p.id)).toEqual(['c', 'b', 'd', 'a']);
  });
});

describe('validateIntentLog', () => {
  const setup = makeSetup(['Ann', 'Ben']);

  it('accepts a normal log', () => {
    expect(validateIntentLog(setup, [intent('POINT', 1), intent('NO_POINT', 2)])).toBe(true);
  });

  it('rejects potting a ball that is already off the table', () => {
    expect(validateIntentLog(setup, [intent('POINT', 1), intent('POINT', 1)])).toBe(false);
  });

  it('rejects a ball outside the range', () => {
    expect(validateIntentLog(setup, [intent('POINT', 9)])).toBe(false);
  });
});
