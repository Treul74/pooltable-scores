import { describe, expect, it } from '@jest/globals';

import { applyMatchToProfiles, buildProfilesFromArchive, createProfile, type PlayerProfile } from '../history';
import {
  canRemovePlayer,
  checkPlayerName,
  findPlayerByName,
  linkLegacyData,
  registerLineup,
  removePlayer,
  renamePlayer,
  sortPlayersForPicking,
} from '../players';
import { game } from './fixtures';

const mike = createProfile('id-mike', 'Mike');
const ann = createProfile('id-ann', 'Ann');

/** Ids p1, p2, ... for new players, so results are predictable. */
function idMaker() {
  let n = 0;
  return () => `p${++n}`;
}

describe('player names', () => {
  it('finds a saved player ignoring case and extra spaces', () => {
    expect(findPlayerByName([mike, ann], '  MIKE ')).toBe(mike);
  });

  it('rejects empty names and names another player already has', () => {
    expect(checkPlayerName([mike], '   ')).toBe('empty');
    expect(checkPlayerName([mike], 'mike')).toBe('taken');
    expect(checkPlayerName([mike], 'Mike T')).toBeNull();
    expect(checkPlayerName([mike], 'MIKE', 'id-mike')).toBeNull(); // renaming Mike himself
  });
});

describe('registerLineup', () => {
  it('reuses saved players and adds new names to the list', () => {
    const { players, matchPlayers } = registerLineup(
      [mike, ann],
      [{ id: 'id-mike', name: 'Mike' }, { id: null, name: '  Big   Lou ' }],
      idMaker(),
    );
    expect(matchPlayers).toEqual([
      { id: 'id-mike', name: 'Mike' },
      { id: 'p1', name: 'Big Lou' },
    ]);
    expect(players.map((p) => p.name)).toEqual(['Mike', 'Ann', 'Big Lou']);
  });

  it('uses the current name of a player renamed since the lineup was saved', () => {
    const renamed = renamePlayer([mike], 'id-mike', 'Mikey');
    const { matchPlayers } = registerLineup(renamed, [{ id: 'id-mike', name: 'Mike' }], idMaker());
    expect(matchPlayers).toEqual([{ id: 'id-mike', name: 'Mikey' }]);
  });

  it('matches a typed name to the saved player with that name', () => {
    const { players, matchPlayers } = registerLineup([mike], [{ id: null, name: 'mike' }], idMaker());
    expect(matchPlayers).toEqual([{ id: 'id-mike', name: 'Mike' }]);
    expect(players).toHaveLength(1);
  });

  it('adds a player again if a remembered id was deleted', () => {
    const { matchPlayers } = registerLineup([], [{ id: 'gone', name: 'Cal' }], idMaker());
    expect(matchPlayers).toEqual([{ id: 'p1', name: 'Cal' }]);
  });
});

describe('renaming and removing', () => {
  it('renaming keeps the id and stats', () => {
    const played = applyMatchToProfiles([], game('g1', ['Mike', 'Ann']));
    const renamed = renamePlayer(played, 'id-Mike', 'Mike T');
    expect(renamed.find((p) => p.id === 'id-Mike')).toMatchObject({ name: 'Mike T', lifetimeWins: 1 });
  });

  it('refuses a name another player has', () => {
    expect(() => renamePlayer([mike, ann], 'id-ann', 'mike')).toThrow();
  });

  it('only removes players without saved games', () => {
    const played = applyMatchToProfiles([], game('g1', ['Mike', 'Ann']));
    expect(canRemovePlayer(played[0])).toBe(false);
    expect(removePlayer(played, 'id-Mike')).toHaveLength(2);
    expect(removePlayer([mike, ann], 'id-mike')).toEqual([ann]);
  });

  it('lists the most active players first', () => {
    const busy: PlayerProfile = { ...ann, totalGamesPlayed: 3 };
    expect(sortPlayersForPicking([mike, busy]).map((p) => p.name)).toEqual(['Ann', 'Mike']);
  });
});

describe('linkLegacyData', () => {
  /** Older versions: a new player id in every game. */
  function legacyGame(matchId: string, names: string[]) {
    const g = game(matchId, names);
    const id = (name: string) => `${name.toLowerCase()}-${matchId}`;
    return {
      ...g,
      winnerId: id(names[0]),
      finalStandings: g.finalStandings.map((s) => ({ ...s, playerId: id(s.name) })),
      logs: [{ id: 'l1', timestamp: 1, playerId: id(names[0]), playerName: names[0], targetBall: 1, resolvedBall: 1, outcome: 'POINT' as const, value: 1, wasEdited: false }],
    };
  }

  it('links old games to one player per name and rebuilds their stats', () => {
    const { archive, players, changedMatchIds } = linkLegacyData([], [legacyGame('g1', ['Ann', 'Ben']), legacyGame('g2', ['ann', 'Ben'])]);
    expect(changedMatchIds).toEqual(['g1', 'g2']);
    expect(players.map((p) => p.id)).toEqual(['ann', 'ben']);
    expect(archive[1]).toMatchObject({ winnerId: 'ann', logs: [{ playerId: 'ann' }] });
    expect(buildProfilesFromArchive(archive).find((p) => p.id === 'ann')).toMatchObject({ totalGamesPlayed: 2, lifetimeWins: 2 });
  });

  it('merges old duplicate profiles of one name, keeping balances', () => {
    const base = { lifetimeWins: 1, lifetimePoints: 5, totalGamesPlayed: 1, totalRaces: 0 };
    const { players } = linkLegacyData(
      [
        { ...base, id: 'old-1', name: 'Ann', tokenBalance: 1 },
        { ...base, id: 'ann', name: 'ANN ', tokenBalance: 0 },
      ],
      [],
    );
    expect(players).toEqual([
      { id: 'ann', name: 'Ann', lifetimeWins: 2, lifetimePoints: 10, totalGamesPlayed: 2, tokenBalance: 1, totalRaces: 0 },
    ]);
  });

  it('links an old game to its upgraded player even after a rename', () => {
    // "Mike" was upgraded to id "mike", then renamed; a new player is now called Mike.
    const players = [{ ...createProfile('mike', 'Mike T'), totalGamesPlayed: 1 }, createProfile('p9', 'Mike')];
    const { archive, players: after } = linkLegacyData(players, [legacyGame('g1', ['Mike', 'Ann'])]);
    expect(archive[0].winnerId).toBe('mike');
    expect(new Set(after.map((p) => p.id)).size).toBe(after.length); // no duplicate ids
  });

  it('leaves current data unchanged', () => {
    const archive = [game('g1', ['Ann', 'Ben'])];
    const players = buildProfilesFromArchive(archive);
    const result = linkLegacyData(players, archive);
    expect(result.changedMatchIds).toEqual([]);
    expect(result.archive[0]).toBe(archive[0]);
    expect(result.players).toEqual(players);
  });
});
