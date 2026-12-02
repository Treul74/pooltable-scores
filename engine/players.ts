/**
 * The saved player list.
 *
 * Every player has a permanent id. Lifetime stats, token balances and archived
 * games refer to that id, so renaming a player keeps their history. Names are
 * unique in the list (ignoring case and extra spaces): two different people
 * called Mike are saved as, for example, "Mike" and "Mike T", so every screen
 * can tell them apart.
 *
 * The list is stored as PlayerProfile[] (see history.ts). Pure functions only.
 */
import { createProfile, playerKey, type ArchivedMatchResult, type PlayerProfile } from './history';

/** A player in the Game Setup lineup. id is null for a name not yet in the list. */
export type LineupEntry = { id: string | null; name: string };

/** A player as a new game needs them: always with a saved-list id. */
export type MatchPlayer = { id: string; name: string };

export type NameProblem = 'empty' | 'taken';

/** New random player id. */
export function createPlayerId(): string {
  return `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Trim and collapse spaces: "  Mike   T " -> "Mike T". */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** The saved player with this name, ignoring case and spaces. */
export function findPlayerByName(
  players: PlayerProfile[],
  name: string,
  exceptId?: string,
): PlayerProfile | undefined {
  const key = playerKey(name);
  return players.find((p) => p.id !== exceptId && playerKey(p.name) === key);
}

/** Why this name can't be used for a new or renamed player, or null if it can. */
export function checkPlayerName(players: PlayerProfile[], name: string, exceptId?: string): NameProblem | null {
  if (cleanName(name) === '') return 'empty';
  if (findPlayerByName(players, name, exceptId)) return 'taken';
  return null;
}

/**
 * Turn a Game Setup lineup into the players of a new game, adding names that
 * aren't in the list yet. A saved player's current name is used, so a lineup
 * remembered from before a rename shows the new name.
 */
export function registerLineup(
  players: PlayerProfile[],
  lineup: LineupEntry[],
  makeId: () => string = createPlayerId,
): { players: PlayerProfile[]; matchPlayers: MatchPlayer[] } {
  const next = [...players];
  const matchPlayers = lineup.map((entry): MatchPlayer => {
    const saved =
      (entry.id ? next.find((p) => p.id === entry.id) : undefined) ?? findPlayerByName(next, entry.name);
    if (saved) return { id: saved.id, name: saved.name };
    const created = createProfile(makeId(), cleanName(entry.name));
    next.push(created);
    return { id: created.id, name: created.name };
  });
  return { players: next, matchPlayers };
}

/** Rename a player. Throws if the name is empty or used by another player: check with checkPlayerName first. */
export function renamePlayer(players: PlayerProfile[], id: string, name: string): PlayerProfile[] {
  const problem = checkPlayerName(players, name, id);
  if (problem) throw new Error(`Cannot rename player: name is ${problem}`);
  return players.map((p) => (p.id === id ? { ...p, name: cleanName(name) } : p));
}

/** Only players without saved games can be deleted, so History never points at a missing player. */
export function canRemovePlayer(player: PlayerProfile): boolean {
  return player.totalGamesPlayed <= 0;
}

export function removePlayer(players: PlayerProfile[], id: string): PlayerProfile[] {
  return players.filter((p) => p.id !== id || !canRemovePlayer(p));
}

/** Players who have played at least one saved game (for balances and rankings). */
export function playersWithGames(players: PlayerProfile[]): PlayerProfile[] {
  return players.filter((p) => p.totalGamesPlayed > 0);
}

/** Players for Game Setup suggestions: most games first, then by name. */
export function sortPlayersForPicking(players: PlayerProfile[]): PlayerProfile[] {
  return [...players].sort(
    (a, b) => b.totalGamesPlayed - a.totalGamesPlayed || a.name.localeCompare(b.name),
  );
}

/**
 * Upgrade data saved by older app versions, which gave players a new id in
 * every game and matched them across games by name:
 * 1. Profiles with the same name are merged into one (stats and balances added up).
 * 2. Archived games whose player ids aren't in the list are linked to the
 *    saved player with that name (one is created if there is none).
 *
 * Safe to run on every start: current data passes through unchanged, because
 * names in the list are unique and games already use list ids.
 */
export function linkLegacyData<T extends ArchivedMatchResult>(
  players: PlayerProfile[],
  archive: T[],
): { players: PlayerProfile[]; archive: T[]; changedMatchIds: string[] } {
  // 1. Merge profiles that share a name. Prefer an id equal to the name key
  //    (what the previous version used), so links made by it stay valid.
  const byName = new Map<string, PlayerProfile>();
  for (const p of players) {
    const key = playerKey(p.name);
    const prev = byName.get(key);
    if (!prev) {
      byName.set(key, { ...p });
      continue;
    }
    byName.set(key, {
      ...prev,
      id: prev.id === key ? prev.id : p.id === key ? p.id : prev.id,
      lifetimeWins: prev.lifetimeWins + p.lifetimeWins,
      lifetimePoints: prev.lifetimePoints + p.lifetimePoints,
      totalGamesPlayed: prev.totalGamesPlayed + p.totalGamesPlayed,
      tokenBalance: prev.tokenBalance + p.tokenBalance,
      totalRaces: prev.totalRaces + p.totalRaces,
    });
  }
  const nextPlayers = [...byName.values()];
  const byId = new Map(nextPlayers.map((p) => [p.id, p]));
  const ids = new Set(byId.keys());

  // 2. Point every game at saved players.
  const changedMatchIds: string[] = [];
  const nextArchive = archive.map((match) => {
    const remap = new Map<string, string>();
    for (const s of match.finalStandings) {
      if (ids.has(s.playerId)) continue;
      const key = playerKey(s.name);
      // An earlier upgrade saved this name's player with the name key as id;
      // they keep their old games even if they have been renamed since.
      let saved = byId.get(key) ?? byName.get(key);
      if (!saved) {
        saved = createProfile(key, s.name);
        byName.set(key, saved);
        byId.set(saved.id, saved);
        nextPlayers.push(saved);
        ids.add(saved.id);
      }
      remap.set(s.playerId, saved.id);
    }
    if (remap.size === 0) return match;
    changedMatchIds.push(match.matchId);
    const to = (id: string) => remap.get(id) ?? id;
    return {
      ...match,
      winnerId: to(match.winnerId),
      finalStandings: match.finalStandings.map((s) => ({ ...s, playerId: to(s.playerId) })),
      logs: match.logs.map((l) => ({ ...l, playerId: to(l.playerId) })),
    };
  });

  return { players: nextPlayers, archive: nextArchive, changedMatchIds };
}
