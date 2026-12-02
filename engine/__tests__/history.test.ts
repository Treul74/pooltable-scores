import { describe, expect, it } from '@jest/globals';

import {
  applyMatchToProfiles,
  buildArchivedMatch,
  buildProfilesFromArchive,
  mergeProfilesByName,
  playerKey,
  settleProfileBalance,
  type ArchivedMatchResult,
} from '../history';
import { replayLogs } from '../numericalRotation/replayLogs';
import { intent, makeSetup } from './fixtures';

/** An archived game between the given names; the first name wins. */
function game(matchId: string, names: string[], timestamp = 1): ArchivedMatchResult {
  return {
    matchId,
    timestamp,
    winnerId: `${matchId}-0`,
    victoryMethod: 'Final Clearance',
    ballRange: { start: 1, end: 3 },
    finalStandings: names.map((name, i) => ({
      playerId: `${matchId}-${i}`, // every game gives players new ids
      name,
      finalScore: 10 - i,
      racesCommitted: i,
      finalRank: i + 1,
    })),
    logs: [],
  };
}

describe('playerKey', () => {
  it('treats case and extra spaces as the same player', () => {
    expect(playerKey('  Mary   Jane ')).toBe(playerKey('mary jane'));
  });
});

describe('buildArchivedMatch', () => {
  const setup = makeSetup(['Ann', 'Ben']);

  it('returns null for a game that is not finished', () => {
    expect(buildArchivedMatch('m1', setup, replayLogs(setup, []))).toBeNull();
  });

  it('records the winner, the victory method and ranked standings', () => {
    const match = replayLogs(setup, [intent('POINT', 1), intent('NO_POINT', 2), intent('POINT', 3)]);
    const result = buildArchivedMatch('m1', setup, match, 42);
    expect(result).toMatchObject({ matchId: 'm1', timestamp: 42, winnerId: 'p1', victoryMethod: 'Final Clearance' });
    expect(result?.finalStandings.map((s) => [s.name, s.finalRank])).toEqual([
      ['Ben', 1],
      ['Ann', 2],
    ]);
  });
});

describe('player profiles', () => {
  it('adds up one player across games even though their id changes', () => {
    const profiles = buildProfilesFromArchive([game('g1', ['Ann', 'Ben']), game('g2', ['ann', 'Ben'], 2)]);
    const ann = profiles.find((p) => p.id === playerKey('Ann'));
    expect(profiles).toHaveLength(2);
    expect(ann).toMatchObject({ totalGamesPlayed: 2, lifetimeWins: 2, tokenBalance: 2 });
  });

  it('keeps a settled balance settled when more games are played', () => {
    let profiles = applyMatchToProfiles([], game('g1', ['Ann', 'Ben']));
    profiles = settleProfileBalance(profiles, playerKey('Ben')); // Ben paid his -1
    profiles = applyMatchToProfiles(profiles, game('g2', ['Ann', 'Ben']));
    expect(profiles.find((p) => p.name === 'Ben')?.tokenBalance).toBe(-1); // only the new loss
  });

  it('removing a game takes it back out, and drops players with no games left', () => {
    const g1 = game('g1', ['Ann', 'Ben']);
    const g2 = game('g2', ['Ann', 'Cal']);
    const profiles = applyMatchToProfiles(applyMatchToProfiles([], g1), g2);
    const after = applyMatchToProfiles(profiles, g2, -1);
    expect(after.map((p) => p.name).sort()).toEqual(['Ann', 'Ben']);
    expect(after.find((p) => p.name === 'Ann')).toMatchObject({ totalGamesPlayed: 1, lifetimeWins: 1 });
  });

  it('merges old per-game profiles of the same person, keeping their balances', () => {
    const base = { lifetimeWins: 1, lifetimePoints: 5, totalGamesPlayed: 1, totalRaces: 0 };
    const merged = mergeProfilesByName([
      { ...base, id: 'old-1', name: 'Ann', tokenBalance: 1 },
      { ...base, id: 'old-2', name: 'ANN ', tokenBalance: 0 },
    ]);
    expect(merged).toEqual([
      { id: 'ann', name: 'Ann', lifetimeWins: 2, lifetimePoints: 10, totalGamesPlayed: 2, tokenBalance: 1, totalRaces: 0 },
    ]);
  });
});
