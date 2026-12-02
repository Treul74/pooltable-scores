import { AsyncStorage as KVAsyncStorage } from 'expo-sqlite/kv-store';

import { STORAGE_KEYS } from './keys';
import { getJSON, setJSON } from './jsonStore';
import { DEFAULT_APP_META } from './defaults';
import type { AppMeta, ArchiveMatchEntry } from './types';
import { isAppMeta, isArchiveMatchEntry } from './validate';

const LEGACY_MATCHES_KEY = 'history_matches_v1';
const LEGACY_PROFILES_KEY = 'history_profiles_v1';

function safeParseJSON(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function toArchiveEntry(legacy: any): ArchiveMatchEntry | null {
  if (!legacy || typeof legacy !== 'object') return null;

  const matchId = String(legacy.matchId ?? '');
  const timestamp = Number(legacy.timestamp ?? NaN);
  const winnerId = String(legacy.winnerId ?? '');
  const victoryMethod = legacy.victoryMethod;
  const ballRange = legacy.ballRange;
  const finalStandings = legacy.finalStandings;
  const fullLogs = legacy.fullLogs ?? legacy.logs;

  if (!matchId || !Number.isFinite(timestamp) || !winnerId) return null;
  if (!ballRange || typeof ballRange !== 'object') return null;
  if (!Array.isArray(finalStandings)) return null;
  if (!Array.isArray(fullLogs)) return null;

  const entry: ArchiveMatchEntry = {
    schemaVersion: DEFAULT_APP_META.schemaVersion,
    matchId,
    timestamp,
    isCompleted: true,
    winnerId,
    victoryMethod,
    ballRange: { start: Number(ballRange.start), end: Number(ballRange.end) },
    finalStandings,
    logs: fullLogs,
    synced: false,
  };

  return isArchiveMatchEntry(entry) ? entry : null;
}

export async function migrateLegacyKvStoreToAsyncStorageIfNeeded(): Promise<{
  appMeta: AppMeta;
  migrated: boolean;
}> {
  const existingMeta = await getJSON<AppMeta>(STORAGE_KEYS.APP_META, { validate: isAppMeta });
  const meta: AppMeta = existingMeta ?? { ...DEFAULT_APP_META };

  if (meta.migration?.legacyKvStoreMigratedAt) {
    return { appMeta: meta, migrated: false };
  }

  const existingArchiveRaw = await getJSON<unknown>(STORAGE_KEYS.MATCH_ARCHIVE);
  const existingProfilesRaw = await getJSON<unknown>(STORAGE_KEYS.PLAYER_PROFILES);
  const hasExistingArchive = Array.isArray(existingArchiveRaw) && existingArchiveRaw.length > 0;
  const hasExistingProfiles = Array.isArray(existingProfilesRaw) && existingProfilesRaw.length > 0;

  let migrated = false;

  let legacyMatches: unknown = null;
  let legacyProfiles: unknown = null;

  try {
    const raw = await KVAsyncStorage.getItem(LEGACY_MATCHES_KEY);
    legacyMatches = safeParseJSON(raw);
  } catch {}
  try {
    const raw = await KVAsyncStorage.getItem(LEGACY_PROFILES_KEY);
    legacyProfiles = safeParseJSON(raw);
  } catch {}

  if (!hasExistingArchive && Array.isArray(legacyMatches) && legacyMatches.length > 0) {
    const converted: ArchiveMatchEntry[] = [];
    for (const m of legacyMatches) {
      const entry = toArchiveEntry(m);
      if (entry) converted.push(entry);
    }
    await setJSON(STORAGE_KEYS.MATCH_ARCHIVE, converted);
    migrated = migrated || converted.length > 0;
  }

  if (!hasExistingProfiles && Array.isArray(legacyProfiles) && legacyProfiles.length > 0) {
    await setJSON(STORAGE_KEYS.PLAYER_PROFILES, legacyProfiles);
    migrated = true;
  }

  if (Array.isArray(legacyMatches) || Array.isArray(legacyProfiles)) {
    const nextMeta: AppMeta = {
      ...meta,
      migration: { ...(meta.migration ?? {}), legacyKvStoreMigratedAt: Date.now() },
    };
    await setJSON(STORAGE_KEYS.APP_META, nextMeta);
    return { appMeta: nextMeta, migrated };
  }

  // Nothing to migrate, but still initialize APP_META if missing.
  if (!existingMeta) {
    await setJSON(STORAGE_KEYS.APP_META, meta);
  }

  return { appMeta: meta, migrated: false };
}

