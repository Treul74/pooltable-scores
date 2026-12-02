import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { STORAGE_KEYS, getJSON, removeKey, setJSON, isActiveMatchDTO, isAppMeta, isArchiveMatchEntry } from '@/storage';
import { DEFAULT_APP_META } from '@/storage/defaults';
import { migrateLegacyKvStoreToAsyncStorageIfNeeded } from '@/storage/migrateLegacy';
import type { ActiveMatchDTO, AppMeta, ArchiveMatchEntry } from '@/storage/types';
import {
  applyMatchToProfiles,
  buildProfilesFromArchive,
  mergeProfilesByName,
  type PlayerProfile,
} from '@/engine/history';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isCreatingAccount, supabase } from '@/lib/supabaseClient';
import {
  deleteArchivedMatch as deleteArchivedMatchRemote,
  loadRemoteSnapshot,
  replacePlayerProfiles as replacePlayerProfilesRemote,
  upsertActiveMatch as upsertActiveMatchRemote,
  upsertAppMeta as upsertAppMetaRemote,
  upsertArchivedMatch as upsertArchivedMatchRemote,
} from '@/lib/supabaseRepo';

const LOCAL_USER_ID_KEY = 'AUTH_USER_ID';

function uniqBy<T>(arr: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of arr) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

function mergeActiveMatch(
  local: ActiveMatchDTO | null,
  remote: { dto: ActiveMatchDTO; updatedAtMs: number } | null,
): ActiveMatchDTO | null {
  if (!local && !remote) return null;
  if (!local) return remote!.dto;
  if (!remote) return local;

  const localLogs = local.logs.length;
  const remoteLogs = remote.dto.logs.length;
  if (localLogs !== remoteLogs) return localLogs > remoteLogs ? local : remote.dto;

  // Tie-breakers: prefer more recently updated remote, then latest timestamp.
  if (remote.updatedAtMs > local.timestamp) return remote.dto;
  if (remote.dto.timestamp > local.timestamp) return remote.dto;
  return local;
}

function mergeArchive(
  local: ArchiveMatchEntry[],
  remote: { entry: ArchiveMatchEntry; updatedAtMs: number }[],
): ArchiveMatchEntry[] {
  const map = new Map<string, { entry: ArchiveMatchEntry; updatedAtMs: number }>();

  for (const e of local) {
    map.set(e.matchId, { entry: e, updatedAtMs: e.timestamp });
  }

  for (const r of remote) {
    const prev = map.get(r.entry.matchId);
    if (!prev) {
      map.set(r.entry.matchId, r);
      continue;
    }
    // Prefer the newest record; local uses its timestamp as a proxy for "last write".
    if (r.updatedAtMs > prev.updatedAtMs) map.set(r.entry.matchId, r);
  }

  return [...map.values()].map((v) => v.entry).sort((a, b) => a.timestamp - b.timestamp);
}

function mergeProfiles(
  local: PlayerProfile[],
  remote: { profile: PlayerProfile; updatedAtMs: number }[],
): PlayerProfile[] {
  // Offline-first: this device's profiles (with its settlements) win. A new
  // device has none yet, so it takes the profiles saved in the cloud.
  if (local.length > 0) return local;
  return mergeProfilesByName(remote.map((r) => r.profile));
}

function mergeAppMeta(local: AppMeta, remote: { meta: AppMeta; updatedAtMs: number } | null): AppMeta {
  if (!remote) return local;
  const combinedQueue = uniqBy(
    [...local.syncQueue, ...remote.meta.syncQueue],
    (q) => `${q.type}:${q.matchId}`,
  );
  return {
    schemaVersion: 1,
    lastSyncedAt: Math.max(local.lastSyncedAt ?? 0, remote.meta.lastSyncedAt ?? 0) || null,
    syncQueue: combinedQueue,
    migration: local.migration ?? remote.meta.migration,
    lastCorruptionAt: local.lastCorruptionAt ?? remote.meta.lastCorruptionAt,
  };
}

type AppDataContextType = {
  isBootstrapped: boolean;

  activeMatch: ActiveMatchDTO | null;
  matchArchive: ArchiveMatchEntry[];
  playerProfiles: PlayerProfile[];
  appMeta: AppMeta;

  setActiveMatch: (m: ActiveMatchDTO | null) => Promise<void>;
  clearActiveMatch: () => Promise<void>;

  setMatchArchive: (next: ArchiveMatchEntry[]) => Promise<void>;
  /** Archive a confirmed game and add it to the players' lifetime stats. */
  addArchivedMatch: (entry: ArchiveMatchEntry) => Promise<void>;
  /** Remove a game from the archive and take it back out of the players' stats. */
  removeArchivedMatch: (matchId: string) => Promise<void>;

  setPlayerProfiles: (next: PlayerProfile[]) => Promise<void>;

  setAppMeta: (next: AppMeta) => Promise<void>;
  updateAppMeta: (patch: Partial<AppMeta>) => Promise<void>;
};

const AppDataContext = createContext<AppDataContextType | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [isBootstrapped, setIsBootstrapped] = useState(false);
  const [activeMatch, setActiveMatchState] = useState<ActiveMatchDTO | null>(null);
  const [matchArchive, setMatchArchiveState] = useState<ArchiveMatchEntry[]>([]);
  const [playerProfiles, setPlayerProfilesState] = useState<PlayerProfile[]>([]);
  const [appMeta, setAppMetaState] = useState<AppMeta>(DEFAULT_APP_META);

  const bootstrapOnce = useRef(false);
  const syncInFlightRef = useRef(false);

  const activeMatchRef = useRef<ActiveMatchDTO | null>(null);
  const matchArchiveRef = useRef<ArchiveMatchEntry[]>([]);
  const playerProfilesRef = useRef<PlayerProfile[]>([]);
  const appMetaRef = useRef<AppMeta>(DEFAULT_APP_META);

  useEffect(() => { activeMatchRef.current = activeMatch; }, [activeMatch]);
  useEffect(() => { matchArchiveRef.current = matchArchive; }, [matchArchive]);
  useEffect(() => { playerProfilesRef.current = playerProfiles; }, [playerProfiles]);
  useEffect(() => { appMetaRef.current = appMeta; }, [appMeta]);

  /** Flag archived games as uploaded (saved locally too). */
  const markArchiveSynced = useCallback((ids: Set<string>) => {
    const next = matchArchiveRef.current.map((m) => (ids.has(m.matchId) ? { ...m, synced: true } : m));
    matchArchiveRef.current = next;
    setMatchArchiveState(next);
    void setJSON(STORAGE_KEYS.MATCH_ARCHIVE, next);
  }, []);

  const syncWithSupabase = useCallback(async () => {
    if (syncInFlightRef.current) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    syncInFlightRef.current = true;
    try {
      const remote = await loadRemoteSnapshot();
      if (!remote) return;

      const localActive = activeMatchRef.current;
      const localArchive = matchArchiveRef.current;
      const localProfiles = playerProfilesRef.current;
      const localMeta = appMetaRef.current;

      const mergedActive = mergeActiveMatch(localActive, remote.activeMatch);
      const mergedArchive = mergeArchive(localArchive, remote.matchArchive);
      const mergedProfiles = mergeProfiles(localProfiles, remote.playerProfiles);
      const mergedMeta = mergeAppMeta(localMeta, remote.appMeta);

      // Persist merged snapshot locally (cache remains source for UI reads).
      setActiveMatchState(mergedActive);
      setMatchArchiveState(mergedArchive);
      setPlayerProfilesState(mergedProfiles);
      setAppMetaState(mergedMeta);

      await Promise.all([
        mergedActive ? setJSON(STORAGE_KEYS.ACTIVE_MATCH, mergedActive) : removeKey(STORAGE_KEYS.ACTIVE_MATCH),
        setJSON(STORAGE_KEYS.MATCH_ARCHIVE, mergedArchive),
        setJSON(STORAGE_KEYS.PLAYER_PROFILES, mergedProfiles),
        setJSON(STORAGE_KEYS.APP_META, mergedMeta),
      ]);

      // Upload local/merged state (always upload + merge, offline-first).
      const remoteMatchIds = new Set(remote.matchArchive.map((r) => r.entry.matchId));
      const toUpload = mergedArchive.filter((e) => (e.synced ?? false) === false || !remoteMatchIds.has(e.matchId));

      const [, ...uploaded] = await Promise.all([
        upsertActiveMatchRemote(mergedActive),
        ...toUpload.map((e) => upsertArchivedMatchRemote(e)),
        replacePlayerProfilesRemote(mergedProfiles),
        upsertAppMetaRemote(mergedMeta),
      ]);

      // Remember what reached the cloud so later syncs don't upload it again.
      const uploadedIds = new Set(toUpload.filter((_, i) => uploaded[i] === true).map((e) => e.matchId));
      if (uploadedIds.size > 0) markArchiveSynced(uploadedIds);
    } catch (e) {
      console.warn('[AppData] supabase sync error', e);
    } finally {
      syncInFlightRef.current = false;
    }
  }, [markArchiveSynced]);

  useEffect(() => {
    if (bootstrapOnce.current) return;
    bootstrapOnce.current = true;

    let cancelled = false;

    (async () => {
      await migrateLegacyKvStoreToAsyncStorageIfNeeded();

      const meta = (await getJSON<AppMeta>(STORAGE_KEYS.APP_META, { validate: isAppMeta })) ?? { ...DEFAULT_APP_META };

      const archiveRaw = await getJSON<unknown>(STORAGE_KEYS.MATCH_ARCHIVE);
      const archive =
        Array.isArray(archiveRaw)
          ? (archiveRaw.filter((m) => isArchiveMatchEntry(m)) as ArchiveMatchEntry[])
          : [];

      const profilesRaw = await getJSON<unknown>(STORAGE_KEYS.PLAYER_PROFILES);
      const profiles =
        Array.isArray(profilesRaw) && profilesRaw.length > 0
          ? mergeProfilesByName(profilesRaw as PlayerProfile[]) // also upgrades old per-game ids
          : buildProfilesFromArchive(archive);

      const active = await getJSON<ActiveMatchDTO>(STORAGE_KEYS.ACTIVE_MATCH, { validate: isActiveMatchDTO, clearOnFail: true });

      if (!cancelled) {
        setAppMetaState(meta);
        setMatchArchiveState(archive);
        setPlayerProfilesState(profiles);
        setActiveMatchState(active);
        setIsBootstrapped(true);
      }
    })().catch(async (e) => {
      console.error('[AppData] bootstrap error', e);
      if (!cancelled) setIsBootstrapped(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Kick off a background sync after local bootstrap and on auth changes.
  useEffect(() => {
    if (!isBootstrapped) return;

    const maybeResetForUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id ?? null;
      if (!userId) return;

      const existing = await AsyncStorage.getItem(LOCAL_USER_ID_KEY);
      if (existing && existing !== userId) {
        // Prevent cross-account data bleed on shared devices.
        await Promise.all([
          removeKey(STORAGE_KEYS.ACTIVE_MATCH),
          removeKey(STORAGE_KEYS.MATCH_ARCHIVE),
          removeKey(STORAGE_KEYS.PLAYER_PROFILES),
          removeKey(STORAGE_KEYS.APP_META),
          removeKey(STORAGE_KEYS.USER_PROFILE),
        ]);

        setActiveMatchState(null);
        setMatchArchiveState([]);
        setPlayerProfilesState([]);
        setAppMetaState(DEFAULT_APP_META);
      }

      await AsyncStorage.setItem(LOCAL_USER_ID_KEY, userId);
    };

    maybeResetForUser().then(syncWithSupabase).catch(() => {});

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (isCreatingAccount()) return; // sign-up's temporary session: not a real sign-in
      if (session?.user?.id) {
        await maybeResetForUser();
        await syncWithSupabase();
      }
    });

    return () => subscription.unsubscribe();
  }, [isBootstrapped, syncWithSupabase]);

  const setActiveMatch = useCallback(async (m: ActiveMatchDTO | null) => {
    setActiveMatchState(m);
    if (!m) {
      await removeKey(STORAGE_KEYS.ACTIVE_MATCH);
      void upsertActiveMatchRemote(null);
      return;
    }
    await setJSON(STORAGE_KEYS.ACTIVE_MATCH, m);
    void upsertActiveMatchRemote(m);
  }, []);

  const clearActiveMatch = useCallback(async () => {
    await setActiveMatch(null);
  }, [setActiveMatch]);

  const setMatchArchive = useCallback(async (next: ArchiveMatchEntry[]) => {
    const prev = matchArchiveRef.current;
    const prevIds = new Set(prev.map((m) => m.matchId));
    const nextIds = new Set(next.map((m) => m.matchId));
    const removed = [...prevIds].filter((id) => !nextIds.has(id));

    matchArchiveRef.current = next;
    setMatchArchiveState(next);
    await setJSON(STORAGE_KEYS.MATCH_ARCHIVE, next);

    // Propagate deletions to Supabase (write-through).
    for (const matchId of removed) {
      void deleteArchivedMatchRemote(matchId);
    }
  }, []);

  const setPlayerProfiles = useCallback(async (next: PlayerProfile[]) => {
    playerProfilesRef.current = next;
    setPlayerProfilesState(next);
    await setJSON(STORAGE_KEYS.PLAYER_PROFILES, next);
    void replacePlayerProfilesRemote(next);
  }, []);

  const addArchivedMatch = useCallback(async (entry: ArchiveMatchEntry) => {
    const prev = matchArchiveRef.current;
    if (prev.some((m) => m.matchId === entry.matchId)) return;
    const next = [...prev, entry];
    matchArchiveRef.current = next;
    setMatchArchiveState(next);
    await Promise.all([
      setJSON(STORAGE_KEYS.MATCH_ARCHIVE, next),
      setPlayerProfiles(applyMatchToProfiles(playerProfilesRef.current, entry, 1)),
    ]);
    if (await upsertArchivedMatchRemote(entry)) markArchiveSynced(new Set([entry.matchId]));
  }, [setPlayerProfiles, markArchiveSynced]);

  const removeArchivedMatch = useCallback(async (matchId: string) => {
    const prev = matchArchiveRef.current;
    const removed = prev.find((m) => m.matchId === matchId);
    if (!removed) return;
    const next = prev.filter((m) => m.matchId !== matchId);
    matchArchiveRef.current = next;
    setMatchArchiveState(next);
    await Promise.all([
      setJSON(STORAGE_KEYS.MATCH_ARCHIVE, next),
      setPlayerProfiles(applyMatchToProfiles(playerProfilesRef.current, removed, -1)),
    ]);
    void deleteArchivedMatchRemote(matchId);
  }, [setPlayerProfiles]);

  const setAppMeta = useCallback(async (next: AppMeta) => {
    setAppMetaState(next);
    await setJSON(STORAGE_KEYS.APP_META, next);
    void upsertAppMetaRemote(next);
  }, []);

  const updateAppMeta = useCallback(async (patch: Partial<AppMeta>) => {
    setAppMetaState((prev) => {
      const next = { ...prev, ...patch };
      setJSON(STORAGE_KEYS.APP_META, next);
      void upsertAppMetaRemote(next);
      return next;
    });
  }, []);

  const value = useMemo<AppDataContextType>(() => ({
    isBootstrapped,
    activeMatch,
    matchArchive,
    playerProfiles,
    appMeta,
    setActiveMatch,
    clearActiveMatch,
    setMatchArchive,
    addArchivedMatch,
    removeArchivedMatch,
    setPlayerProfiles,
    setAppMeta,
    updateAppMeta,
  }), [
    isBootstrapped,
    activeMatch,
    matchArchive,
    playerProfiles,
    appMeta,
    setActiveMatch,
    clearActiveMatch,
    setMatchArchive,
    addArchivedMatch,
    removeArchivedMatch,
    setPlayerProfiles,
    setAppMeta,
    updateAppMeta,
  ]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextType {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}

