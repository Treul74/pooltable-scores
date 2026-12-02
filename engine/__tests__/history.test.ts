import { describe, expect, it } from '@jest/globals';

import {
  applyMatchToProfiles,
  buildArchivedMatch,
  buildProfilesFromArchive,
  playerKey,
  settleProfileBalance,
} from '../history';
import { replayLogs } from '../numericalRotation/replayLogs';
import { game, intent, makeSetup } from './fixtures';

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
  it('adds up each player across games by their id', () => {
    const profiles = buildProfilesFromArchive([game('g1', ['Ann', 'Ben']), game('g2', ['Ann', 'Ben'], 2)]);
    expect(profiles).toHaveLength(2);
    expect(profiles.find((p) => p.id === 'id-Ann')).toMatchObject({ totalGamesPlayed: 2, lifetimeWins: 2, tokenBalance: 2 });
  });

  it('keeps two players with different ids apart, even with the same name', () => {
    const g = game('g1', ['Mike', 'Ben']);
    g.finalStandings[1] = { ...g.finalStandings[1], playerId: 'id-Mike-2', name: 'Mike' };
    expect(buildProfilesFromArchive([g])).toHaveLength(2);
  });

  it('keeps a settled balance settled when more games are played', () => {
    let profiles = applyMatchToProfiles([], game('g1', ['Ann', 'Ben']));
    profiles = settleProfileBalance(profiles, 'id-Ben'); // Ben paid his -1
    profiles = applyMatchToProfiles(profiles, game('g2', ['Ann', 'Ben']));
    expect(profiles.find((p) => p.name === 'Ben')?.tokenBalance).toBe(-1); // only the new loss
  });

  it('removing a game takes it back out, and keeps the player in the list', () => {
    const g1 = game('g1', ['Ann', 'Ben']);
    const g2 = game('g2', ['Ann', 'Cal']);
    const profiles = applyMatchToProfiles(applyMatchToProfiles([], g1), g2);
    const after = applyMatchToProfiles(profiles, g2, -1);
    expect(after.find((p) => p.name === 'Ann')).toMatchObject({ totalGamesPlayed: 1, lifetimeWins: 1 });
    expect(after.find((p) => p.name === 'Cal')).toMatchObject({ totalGamesPlayed: 0, tokenBalance: 0 });
  });

  it('keeps the new name of a renamed player when they play again', () => {
    const annie = { ...buildProfilesFromArchive([game('g1', ['Ann', 'Ben'])])[0], name: 'Annie' };
    const profiles = applyMatchToProfiles([annie], game('g2', ['Ann', 'Ben']));
    expect(profiles.find((p) => p.id === 'id-Ann')?.name).toBe('Annie');
  });
});
