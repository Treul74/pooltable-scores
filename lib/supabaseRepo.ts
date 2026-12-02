import type { GameSettings } from '@/contexts/GameSettingsContext';
import type { PlayerProfile } from '@/engine/history';
import { supabase } from '@/lib/supabaseClient';
import type { ActiveMatchDTO, AppMeta, ArchiveMatchEntry } from '@/storage/types';

type IsoString = string;

type ActiveMatchRow = {
  user_id: string;
  schema_version: number;
  match_id: string;
  timestamp_ms: number;
  dto: ActiveMatchDTO;
  updated_at: IsoString;
};

type MatchRow = {
  user_id: string;
  match_id: string;
  schema_version: number;
  timestamp_ms: number;
  winner_id: string;
  victory_method: ArchiveMatchEntry['victoryMethod'];
  ball_start: number;
  ball_end: number;
  final_standings: ArchiveMatchEntry['finalStandings'];
  logs: ArchiveMatchEntry['logs'];
  synced: boolean;
  updated_at: IsoString;
};

type PlayerProfileRow = {
  user_id: string;
  profile_id: string;
  name: string;
  lifetime_wins: number;
  lifetime_points: number;
  total_games_played: number;
  token_balance: number;
  total_races: number;
  updated_at: IsoString;
};

type GameSettingsRow = {
  user_id: string;
  confirm_penalties: boolean;
  auto_resume_unfinished_match: boolean;
  last_setup: GameSettings['lastSetup'];
  updated_at: IsoString;
};

type AppMetaRow = {
  user_id: string;
  schema_version: number;
  last_synced_at_ms: number | null;
  sync_queue: AppMeta['syncQueue'];
  updated_at: IsoString;
};

function isoToMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

async function getAuthedUserId(): Promise<string | null> {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) return null;
  return session?.user?.id ?? null;
}

export type RemoteSnapshot = {
  activeMatch: { dto: ActiveMatchDTO; updatedAtMs: number } | null;
  matchArchive: { entry: ArchiveMatchEntry; updatedAtMs: number }[];
  playerProfiles: { profile: PlayerProfile; updatedAtMs: number }[];
  // enableLongPressRace is device-local (no column in game_settings); callers merge over local settings.
  gameSettings: { settings: Omit<GameSettings, 'enableLongPressRace'>; updatedAtMs: number } | null;
  appMeta: { meta: AppMeta; updatedAtMs: number } | null;
};

export async function loadRemoteSnapshot(): Promise<RemoteSnapshot | null> {
  const userId = await getAuthedUserId();
  if (!userId) return null;

  const [activeRes, matchesRes, profilesRes, settingsRes, metaRes] = await Promise.all([
    supabase
      .from('active_matches')
      .select('user_id, schema_version, match_id, timestamp_ms, dto, updated_at')
      .maybeSingle<ActiveMatchRow>(),
    supabase
      .from('matches')
      .select(
        'user_id, match_id, schema_version, timestamp_ms, winner_id, victory_method, ball_start, ball_end, final_standings, logs, synced, updated_at',
      )
      .order('timestamp_ms', { ascending: false })
      .returns<MatchRow[]>(),
    supabase
      .from('player_profiles')
      .select(
        'user_id, profile_id, name, lifetime_wins, lifetime_points, total_games_played, token_balance, total_races, updated_at',
      )
      .returns<PlayerProfileRow[]>(),
    supabase
      .from('game_settings')
      .select(
        'user_id, confirm_penalties, auto_resume_unfinished_match, last_setup, updated_at',
      )
      .maybeSingle<GameSettingsRow>(),
    supabase
      .from('app_meta')
      .select('user_id, schema_version, last_synced_at_ms, sync_queue, updated_at')
      .maybeSingle<AppMetaRow>(),
  ]);

  if (activeRes.error || matchesRes.error || profilesRes.error || settingsRes.error || metaRes.error) {
    console.warn('[supabaseRepo] loadRemoteSnapshot error', {
      active: activeRes.error?.message,
      matches: matchesRes.error?.message,
      profiles: profilesRes.error?.message,
      settings: settingsRes.error?.message,
      meta: metaRes.error?.message,
    });
    return null;
  }

  const activeMatch =
    activeRes.data?.dto
      ? { dto: activeRes.data.dto, updatedAtMs: isoToMs(activeRes.data.updated_at) }
      : null;

  const matchArchive = (matchesRes.data ?? []).map((r) => ({
    entry: {
      schemaVersion: 1 as const,
      matchId: r.match_id,
      timestamp: r.timestamp_ms,
      isCompleted: true as const,
      winnerId: r.winner_id,
      victoryMethod: r.victory_method,
      ballRange: { start: r.ball_start, end: r.ball_end },
      finalStandings: r.final_standings,
      logs: r.logs,
      synced: r.synced,
    },
    updatedAtMs: isoToMs(r.updated_at),
  }));

  const playerProfiles = (profilesRes.data ?? []).map((r) => ({
    profile: {
      id: r.profile_id,
      name: r.name,
      lifetimeWins: r.lifetime_wins,
      lifetimePoints: r.lifetime_points,
      totalGamesPlayed: r.total_games_played,
      tokenBalance: r.token_balance,
      totalRaces: r.total_races,
    },
    updatedAtMs: isoToMs(r.updated_at),
  }));

  const gameSettings =
    settingsRes.data
      ? {
          settings: {
            confirmPenalties: settingsRes.data.confirm_penalties,
            autoResumeUnfinishedMatch: settingsRes.data.auto_resume_unfinished_match,
            lastSetup: settingsRes.data.last_setup ?? null,
          },
          updatedAtMs: isoToMs(settingsRes.data.updated_at),
        }
      : null
    ;

  const appMeta =
    metaRes.data
      ? {
          meta: {
            schemaVersion: 1 as const,
            lastSyncedAt: metaRes.data.last_synced_at_ms ?? null,
            syncQueue: metaRes.data.sync_queue ?? [],
          },
          updatedAtMs: isoToMs(metaRes.data.updated_at),
        }
      : null;

  return { activeMatch, matchArchive, playerProfiles, gameSettings, appMeta };
}

export async function upsertActiveMatch(dto: ActiveMatchDTO | null): Promise<void> {
  const userId = await getAuthedUserId();
  if (!userId) return;

  if (!dto) {
    const res = await supabase.from('active_matches').delete().eq('user_id', userId);
    if (res.error) console.warn('[supabaseRepo] delete active match error', res.error.message);
    return;
  }

  const res = await supabase
    .from('active_matches')
    .upsert(
      {
        schema_version: dto.schemaVersion,
        match_id: dto.matchId,
        timestamp_ms: dto.timestamp,
        dto,
      },
      { onConflict: 'user_id' },
    );

  if (res.error) console.warn('[supabaseRepo] upsert active match error', res.error.message);
}

/** Save a finished game to the cloud. Returns true once it is stored there. */
export async function upsertArchivedMatch(entry: ArchiveMatchEntry): Promise<boolean> {
  const userId = await getAuthedUserId();
  if (!userId) return false;

  const res = await supabase
    .from('matches')
    .upsert(
      {
        match_id: entry.matchId,
        schema_version: entry.schemaVersion,
        timestamp_ms: entry.timestamp,
        winner_id: entry.winnerId,
        victory_method: entry.victoryMethod,
        ball_start: entry.ballRange.start,
        ball_end: entry.ballRange.end,
        final_standings: entry.finalStandings,
        logs: entry.logs,
        synced: true,
      },
      { onConflict: 'user_id,match_id' },
    );

  if (res.error) {
    console.warn('[supabaseRepo] upsert match error', res.error.message);
    return false;
  }
  return true;
}

export async function deleteArchivedMatch(matchId: string): Promise<void> {
  const userId = await getAuthedUserId();
  if (!userId) return;
  const res = await supabase.from('matches').delete().eq('user_id', userId).eq('match_id', matchId);
  if (res.error) console.warn('[supabaseRepo] delete match error', res.error.message);
}

export async function replacePlayerProfiles(profiles: PlayerProfile[]): Promise<void> {
  const userId = await getAuthedUserId();
  if (!userId) return;

  // Upsert current set
  if (profiles.length > 0) {
    const rows = profiles.map((p) => ({
      profile_id: p.id,
      name: p.name,
      lifetime_wins: p.lifetimeWins,
      lifetime_points: p.lifetimePoints,
      total_games_played: p.totalGamesPlayed,
      token_balance: p.tokenBalance,
      total_races: p.totalRaces,
    }));

    const upsertRes = await supabase.from('player_profiles').upsert(rows, { onConflict: 'user_id,profile_id' });
    if (upsertRes.error) console.warn('[supabaseRepo] upsert profiles error', upsertRes.error.message);
  }

  // Delete anything not present locally (keeps remote exactly matching current state)
  const currentIds = new Set(profiles.map((p) => p.id));
  const remoteIdsRes = await supabase.from('player_profiles').select('profile_id').eq('user_id', userId);
  if (remoteIdsRes.error) {
    console.warn('[supabaseRepo] list profiles error', remoteIdsRes.error.message);
    return;
  }

  const remoteIds = (remoteIdsRes.data ?? []).map((r: { profile_id: string }) => r.profile_id);
  const toDelete = remoteIds.filter((id) => !currentIds.has(id));
  if (toDelete.length === 0) return;

  const delRes = await supabase.from('player_profiles').delete().eq('user_id', userId).in('profile_id', toDelete);
  if (delRes.error) console.warn('[supabaseRepo] delete profiles error', delRes.error.message);
}

export async function upsertGameSettings(settings: GameSettings): Promise<void> {
  const userId = await getAuthedUserId();
  if (!userId) return;

  const res = await supabase
    .from('game_settings')
    .upsert(
      {
        confirm_penalties: settings.confirmPenalties,
        auto_resume_unfinished_match: settings.autoResumeUnfinishedMatch,
        last_setup: settings.lastSetup,
      },
      { onConflict: 'user_id' },
    );

  if (res.error) console.warn('[supabaseRepo] upsert game settings error', res.error.message);
}

export async function upsertAppMeta(meta: AppMeta): Promise<void> {
  const userId = await getAuthedUserId();
  if (!userId) return;

  const res = await supabase
    .from('app_meta')
    .upsert(
      {
        schema_version: meta.schemaVersion,
        last_synced_at_ms: meta.lastSyncedAt,
        sync_queue: meta.syncQueue,
      },
      { onConflict: 'user_id' },
    );

  if (res.error) console.warn('[supabaseRepo] upsert app meta error', res.error.message);
}

export async function resetAllUserData(): Promise<void> {
  const userId = await getAuthedUserId();
  if (!userId) return;

  const results = await Promise.all([
    supabase.from('matches').delete().eq('user_id', userId),
    supabase.from('player_profiles').delete().eq('user_id', userId),
    supabase.from('active_matches').delete().eq('user_id', userId),
    supabase.from('game_settings').delete().eq('user_id', userId),
    supabase.from('app_meta').delete().eq('user_id', userId),
  ]);

  const errors = results.map((r) => r.error?.message).filter(Boolean);
  if (errors.length > 0) console.warn('[supabaseRepo] resetAllUserData errors', errors);
}

// ─── Supabase Storage helpers ─────────────────────────────────────────────────

function getMimeType(uri: string): string {
  // data: URIs embed the mime type directly
  if (uri.startsWith('data:')) {
    const m = uri.match(/^data:([^;,]+)/);
    if (m?.[1]) return m[1];
  }
  const ext = uri.split('.').pop()?.split('?')[0]?.toLowerCase() ?? '';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'heic') return 'image/heic';
  return 'image/jpeg';
}

/**
 * Upload a local file URI to the "app-files" bucket using a deterministic path.
 * Returns the storage path on success, or null on failure.
 *
 * Path: `${userId}/avatars/profile.jpg`  (one object per user, overwritten in-place)
 */
export async function uploadAvatarToStorage(localUri: string, userId: string): Promise<string | null> {
  const contentType = getMimeType(localUri);
  // Deterministic path — one file per user, upserted so old image is replaced.
  const storagePath = `${userId}/avatars/profile.jpg`;

  try {
    let uint8: Uint8Array;

    if (localUri.startsWith('data:')) {
      // data: URI — decode the embedded base64 payload directly (no fetch needed).
      const base64Part = localUri.split(',')[1];
      if (!base64Part) throw new Error('Empty data: URI');
      const binaryStr = atob(base64Part);
      uint8 = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        uint8[i] = binaryStr.charCodeAt(i);
      }
    } else {
      const response = await fetch(localUri);
      const arrayBuffer = await response.arrayBuffer();
      uint8 = new Uint8Array(arrayBuffer);
    }

    const { error } = await supabase.storage
      .from('app-files')
      .upload(storagePath, uint8, { contentType, upsert: true });
    if (error) {
      console.warn('[supabaseRepo] uploadAvatarToStorage error', error.message);
      return null;
    }
    return storagePath;
  } catch (e) {
    console.warn('[supabaseRepo] uploadAvatarToStorage exception', e);
    return null;
  }
}

/** Create a signed URL for a private Storage object. Default TTL: 1 hour. */
export async function createSignedUrl(storagePath: string, expiresInSeconds = 3600): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('app-files')
    .createSignedUrl(storagePath, expiresInSeconds);
  if (error) {
    console.warn('[supabaseRepo] createSignedUrl error', error.message);
    return null;
  }
  return data.signedUrl;
}

/** Remove an object from the "app-files" Storage bucket. Returns false if it failed (e.g. offline). */
export async function deleteStorageFile(storagePath: string): Promise<boolean> {
  try {
    const { error } = await supabase.storage.from('app-files').remove([storagePath]);
    if (error) {
      console.warn('[supabaseRepo] deleteStorageFile error', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.warn('[supabaseRepo] deleteStorageFile exception', e);
    return false;
  }
}

/**
 * Permanently delete the signed-in user's account and all server-side data.
 * Removes the avatar from Storage, then calls the `delete_my_account` RPC, which
 * deletes the auth user (all public tables cascade). Throws on failure.
 */
export async function deleteMyAccount(): Promise<void> {
  const userId = await getAuthedUserId();
  if (!userId) throw new Error('You need to be signed in to delete your account.');

  // Storage objects can't be removed by SQL, so delete the user's files first.
  const folder = `${userId}/avatars`;
  const { data: files } = await supabase.storage.from('app-files').list(folder);
  if (files?.length) {
    await supabase.storage.from('app-files').remove(files.map((f) => `${folder}/${f.name}`));
  }

  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.message);
}

// ─── user_profiles table helpers ─────────────────────────────────────────────

/** Fetch the avatar_path stored in the authenticated user's profile row. */
export async function fetchUserProfileAvatarPath(): Promise<string | null | undefined> {
  // undefined = couldn't find out (offline / no live session); null = no avatar set.
  const userId = await getAuthedUserId();
  if (!userId) return undefined;
  try {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('avatar_path')
      .eq('user_id', userId)
      .maybeSingle<{ avatar_path: string | null }>();
    if (error) {
      console.warn('[supabaseRepo] fetchUserProfileAvatarPath error', error.message);
      return undefined;
    }
    return data?.avatar_path ?? null;
  } catch (e) {
    console.warn('[supabaseRepo] fetchUserProfileAvatarPath exception', e);
    return undefined;
  }
}

/** Upsert avatar_path in the authenticated user's profile row (null to clear). */
export async function upsertUserProfileAvatarPath(pathOrNull: string | null): Promise<boolean> {
  const userId = await getAuthedUserId();
  if (!userId) return false;
  try {
    const { error } = await supabase
      .from('user_profiles')
      .upsert({ user_id: userId, avatar_path: pathOrNull }, { onConflict: 'user_id' });
    if (error) {
      console.warn('[supabaseRepo] upsertUserProfileAvatarPath error', error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.warn('[supabaseRepo] upsertUserProfileAvatarPath exception', e);
    return false;
  }
}

