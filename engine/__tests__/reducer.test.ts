import { describe, expect, it } from '@jest/globals';

import {
  initialMatchEngineState,
  matchEngineReducer,
  type MatchEngineAction,
  type MatchEngineState,
} from '../numericalRotation/reducer';

function run(actions: MatchEngineAction[], from: MatchEngineState = initialMatchEngineState): MatchEngineState {
  return actions.reduce(matchEngineReducer, from);
}

const start: MatchEngineAction = {
  type: 'START_MATCH',
  payload: {
    startBall: 1,
    endBall: 3,
    players: [
      { id: 'a', name: 'Ann' },
      { id: 'b', name: 'Ben' },
    ],
  },
};
const point = (ball: number): MatchEngineAction => ({ type: 'ADD_LOG', payload: { outcome: 'POINT', resolvedBall: ball } });
const noPoint = (ball: number): MatchEngineAction => ({ type: 'ADD_LOG', payload: { outcome: 'NO_POINT', resolvedBall: ball } });

/** Ann pots 1, misses 2, Ben pots 3: Ben wins 3-1. */
const finishedGame = [start, point(1), noPoint(2), point(3)];

describe('matchEngineReducer', () => {
  it('starts a match with a new id and an empty log', () => {
    const s = run([start]);
    expect(s.matchId).toBeTruthy();
    expect(s.intents).toEqual([]);
    expect(s.match?.remainingBalls).toEqual([1, 2, 3]);
  });

  it('ignores a ball that is no longer on the table', () => {
    const s = run([start, point(1), point(1)]);
    expect(s.intents).toHaveLength(1);
  });

  it('UNDO removes the last entry', () => {
    const s = run([start, point(1), noPoint(2), { type: 'UNDO' }]);
    expect(s.intents).toHaveLength(1);
    expect(s.match?.remainingBalls).toEqual([2, 3]);
  });

  it('DELETE_LOG removes an entry and replays the game', () => {
    const s = run([start, point(1)]);
    const next = matchEngineReducer(s, { type: 'DELETE_LOG', payload: { id: s.intents[0].id } });
    expect(next.intents).toHaveLength(0);
    expect(next.match?.players[0].score).toBe(0);
  });

  it('EDIT_LOG recomputes scores, but refuses an edit that breaks later entries', () => {
    const s = run([start, point(1), point(2)]);
    const edited = matchEngineReducer(s, {
      type: 'EDIT_LOG',
      payload: { id: s.intents[0].id, patch: { resolvedBall: 3, value: 3 } },
    });
    expect(edited.match?.players[0].score).toBe(5); // 3 + 2

    // Changing the first pot to ball 2 would make the second pot of ball 2 impossible.
    const broken = matchEngineReducer(s, {
      type: 'EDIT_LOG',
      payload: { id: s.intents[0].id, patch: { resolvedBall: 2, value: 2 } },
    });
    expect(broken).toBe(s);
  });

  it('only concludes a finished game, and locks it until reopened', () => {
    expect(run([start, { type: 'CONCLUDE_MATCH' }]).isConcluded).toBe(false);

    const concluded = run([...finishedGame, { type: 'CONCLUDE_MATCH' }]);
    expect(concluded.isConcluded).toBe(true);
    expect(run([{ type: 'UNDO' }], concluded).intents).toHaveLength(3); // locked

    const reopened = run([{ type: 'REOPEN_MATCH' }, { type: 'UNDO' }], concluded);
    expect(reopened.isConcluded).toBe(false);
    expect(reopened.intents).toHaveLength(2);
  });

  it('NEXT_MATCH starts a new game with players ordered by the last standings', () => {
    const next = run([...finishedGame, { type: 'CONCLUDE_MATCH' }, { type: 'NEXT_MATCH' }]);
    expect(next.setup?.players.map((p) => p.name)).toEqual(['Ben', 'Ann']);
    expect(next.intents).toEqual([]);
    expect(next.isConcluded).toBe(false);
  });

  it('NEXT_MATCH does nothing until the result is confirmed', () => {
    const s = run(finishedGame);
    expect(matchEngineReducer(s, { type: 'NEXT_MATCH' })).toBe(s);
  });
});
