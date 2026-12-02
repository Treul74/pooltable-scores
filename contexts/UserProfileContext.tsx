import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { showMessage } from '@/lib/dialogs';
import {
  clearAvatarCache,
  compressAvatar,
  downloadAsDataUri,
  readAvatarCache,
  writeAvatarCache,
  type AvatarCache,
} from '@/lib/avatarCache';
import {
  createSignedUrl,
  deleteStorageFile,
  fetchUserProfileAvatarPath,
  uploadAvatarToStorage,
  upsertUserProfileAvatarPath,
} from '@/lib/supabaseRepo';
import { STORAGE_KEYS, getJSON, isUserProfile, removeKey, setJSON } from '@/storage';
import type { UserProfile } from '@/storage/types';

function deriveNameFromUser(user: User): string {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName = typeof meta.display_name === 'string' ? meta.display_name : null;
  if (displayName && displayName.trim()) return displayName.trim();
  if (user.email) return user.email.split('@')[0] ?? 'User';
  return 'User';
}

function deriveRoleFromUser(user: User): string | undefined {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const role = typeof meta.role === 'string' ? meta.role : undefined;
  return role?.trim() ? role.trim() : undefined;
}

function deriveUsernameFromUser(user: User): string | undefined {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const username = typeof meta.username === 'string' ? meta.username : undefined;
  if (username?.trim()) return username.trim();
  if (user.email) return user.email.split('@')[0] ?? undefined;
  return undefined;
}

/** Returns true if the URI points to a local/in-memory source (not a Storage path). */
function isLocalUri(uri: string): boolean {
  return (
    uri.startsWith('file://') ||
    uri.startsWith('content://') ||
    uri.startsWith('ph://') ||
    uri.startsWith('blob:') ||
    uri.startsWith('data:')
  );
}

const avatarStoragePath = (userId: string) => `${userId}/avatars/profile.jpg`;
const SIGNED_URL_TTL = 3600; // seconds (1 hour)

type ProfilePatch = Partial<Pick<UserProfile, 'name' | 'phone' | 'avatarUri' | 'avatarCacheUri' | 'role' | 'username'>>;

type UserProfileContextType = {
  profile: UserProfile | null;
  isProfileReady: boolean;
  /** Signed URL of the server copy (online only; used until the offline copy exists). */
  avatarSignedUrl: string | null;
  /**
   * Best URI to display the avatar right now. Prefers the offline copy saved in
   * AsyncStorage (works without internet), then the server's signed URL, else null (initials).
   */
  avatarDisplayUri: string | null;
  /** True when a picture change made offline is still waiting to reach the server. */
  avatarSyncPending: boolean;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
  clearProfile: (opts?: { clearAvatarOnly?: boolean }) => Promise<void>;
};

const UserProfileContext = createContext<UserProfileContextType | null>(null);

export function UserProfileProvider({ children }: { children: React.ReactNode }) {
  const { user, session, authLoading } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  // Which account the profile was last loaded for ('' = signed out). Ready only
  // when that matches the current account, so switching accounts is never "ready" early.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const accountKey = authLoading ? null : (user?.id ?? '');
  const isProfileReady = accountKey !== null && loadedFor === accountKey;
  const [avatarSignedUrl, setAvatarSignedUrl] = useState<string | null>(null);
  const [avatarCache, setAvatarCache] = useState<AvatarCache | null>(null);
  const lastUserIdRef = useRef<string | null>(null);
  const profileRef = useRef<UserProfile | null>(null);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const persist = useCallback(async (next: UserProfile | null) => {
    profileRef.current = next;
    setProfile(next);
    if (!next) {
      await removeKey(STORAGE_KEYS.USER_PROFILE);
      return;
    }
    // The picture itself lives in AVATAR_CACHE (see lib/avatarCache.ts); keep the
    // profile entry small so it always saves.
    const { avatarCacheUri: _cache, ...toStore } = next;
    await setJSON(STORAGE_KEYS.USER_PROFILE, toStore);
  }, []);

  const saveAvatarCache = useCallback(async (next: AvatarCache | null) => {
    setAvatarCache(next);
    if (next) await writeAvatarCache(next);
    else await clearAvatarCache();
  }, []);

  /** Update just the stored Storage path on the profile, if it changed. */
  const setProfileAvatarPath = useCallback(
    async (path: string | undefined) => {
      const current = profileRef.current;
      if (!current || current.avatarUri === path) return;
      await persist({ ...current, avatarUri: path });
    },
    [persist],
  );

  // ── Load the profile + offline picture for the signed-in user (works offline) ──
  useEffect(() => {
    // Wait until auth knows who is signed in; otherwise the saved profile would be
    // wiped at every app start.
    if (authLoading) return;
    let cancelled = false;

    const bootstrap = async () => {
      if (!user?.id) {
        // Signed out: forget the previous user's profile and picture on this device.
        lastUserIdRef.current = null;
        setAvatarSignedUrl(null);
        await saveAvatarCache(null);
        await persist(null);
        if (!cancelled) setLoadedFor('');
        return;
      }
      const authedUser = user;
      const userId = authedUser.id;

      if (lastUserIdRef.current && lastUserIdRef.current !== userId) {
        await removeKey(STORAGE_KEYS.USER_PROFILE);
        await clearAvatarCache();
        setAvatarSignedUrl(null);
      }
      lastUserIdRef.current = userId;

      const existing = await getJSON<UserProfile>(STORAGE_KEYS.USER_PROFILE, { validate: isUserProfile, clearOnFail: true });
      const cache = await readAvatarCache(userId); // null if it belonged to another account
      const now = Date.now();

      const seeded: UserProfile = existing && existing.userId === userId
        ? {
          ...existing,
          email: authedUser.email ?? existing.email,
          name: existing.name?.trim() ? existing.name : deriveNameFromUser(authedUser),
          role: existing.role ?? deriveRoleFromUser(authedUser),
          username: existing.username ?? deriveUsernameFromUser(authedUser),
          lastLoginAt: now,
        }
        : {
          userId,
          name: deriveNameFromUser(authedUser),
          email: authedUser.email ?? '',
          phone: undefined,
          avatarUri: undefined,
          createdAt: now,
          lastLoginAt: now,
          role: deriveRoleFromUser(authedUser),
          username: deriveUsernameFromUser(authedUser),
        };

      if (cancelled) return;
      setAvatarCache(cache);
      await persist(seeded);
      AsyncStorage.setItem('LAST_USER_ID', userId).catch(() => { });
      if (!cancelled) setLoadedFor(userId);
    };

    bootstrap().catch((e) => {
      console.warn('[UserProfile] bootstrap error', e);
      if (!cancelled) setLoadedFor(user?.id ?? '');
    });

    return () => {
      cancelled = true;
    };
  }, [user?.id, authLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Sync the picture with Supabase whenever there is a live (online) session ──
  const hasLiveSession = !!session;
  useEffect(() => {
    if (!isProfileReady || !user?.id || !hasLiveSession) return;
    let cancelled = false;
    const userId = user.id;

    const sync = async () => {
      const cache = await readAvatarCache(userId);
      const startedAt = cache?.updatedAt ?? 0;
      // True if the user hasn't changed the picture while this sync was running.
      const stillCurrent = async () =>
        !cancelled && ((await readAvatarCache(userId))?.updatedAt ?? 0) === startedAt;

      // 1. Push a change made while offline.
      if (cache?.pending === 'upload' && cache.dataUri) {
        const path = await uploadAvatarToStorage(cache.dataUri, userId);
        if (path && (await upsertUserProfileAvatarPath(path)) && (await stillCurrent())) {
          await saveAvatarCache({ ...cache, pending: null });
          await setProfileAvatarPath(path);
        }
        return;
      }
      if (cache?.pending === 'delete') {
        const removed =
          (await deleteStorageFile(avatarStoragePath(userId))) && (await upsertUserProfileAvatarPath(null));
        if (removed && (await stillCurrent())) {
          await saveAvatarCache({ ...cache, pending: null });
          await setProfileAvatarPath(undefined);
        }
        return;
      }

      // 2. Pull the server copy (it may have changed on another device).
      const remotePath = await fetchUserProfileAvatarPath();
      if (remotePath === undefined || cancelled) return; // couldn't reach Supabase
      if (remotePath === null) {
        setAvatarSignedUrl(null);
        if (cache?.dataUri && (await stillCurrent())) {
          await saveAvatarCache({ userId, dataUri: null, pending: null, updatedAt: Date.now() });
        }
        await setProfileAvatarPath(undefined);
        return;
      }

      const url = await createSignedUrl(remotePath, SIGNED_URL_TTL);
      if (!url || cancelled) return;
      setAvatarSignedUrl(url);
      const dataUri = await downloadAsDataUri(url);
      if (dataUri && dataUri !== cache?.dataUri && (await stillCurrent())) {
        await saveAvatarCache({ userId, dataUri, pending: null, updatedAt: Date.now() });
      }
      await setProfileAvatarPath(remotePath);
    };

    sync().catch((e) => console.warn('[UserProfile] avatar sync error', e));
    return () => {
      cancelled = true;
    };
  }, [isProfileReady, user?.id, hasLiveSession, saveAvatarCache, setProfileAvatarPath]);

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      if (!user?.id) {
        showMessage('Not signed in', 'Please sign in to edit your profile.');
        return;
      }
      const userId = user.id;
      const { avatarCacheUri: _ignored, ...rest } = patch; // the picture lives in AVATAR_CACHE
      void _ignored;
      let effectivePatch: ProfilePatch = rest;

      if ('avatarUri' in patch) {
        const newUri = patch.avatarUri;

        if (newUri === undefined || newUri === null) {
          // Remove: hide it right away (also offline), then delete on the server.
          const cache: AvatarCache = { userId, dataUri: null, pending: 'delete', updatedAt: Date.now() };
          await saveAvatarCache(cache);
          setAvatarSignedUrl(null);
          const removed =
            (await deleteStorageFile(profileRef.current?.avatarUri ?? avatarStoragePath(userId))) &&
            (await upsertUserProfileAvatarPath(null));
          if (removed) await saveAvatarCache({ ...cache, pending: null });
          effectivePatch = { ...effectivePatch, avatarUri: undefined };
        } else if (isLocalUri(newUri)) {
          // New photo: shrink it, save the offline copy first, then upload.
          const dataUri = await compressAvatar(newUri);
          if (!dataUri) {
            showMessage('Could not read photo', 'Please try a different image.');
            return;
          }
          const cache: AvatarCache = { userId, dataUri, pending: 'upload', updatedAt: Date.now() };
          await saveAvatarCache(cache);

          const storagePath = await uploadAvatarToStorage(dataUri, userId);
          const saved = !!storagePath && (await upsertUserProfileAvatarPath(storagePath));
          if (saved) {
            await saveAvatarCache({ ...cache, pending: null });
            setAvatarSignedUrl(null); // the offline copy now matches the server copy
            effectivePatch = { ...effectivePatch, avatarUri: storagePath ?? undefined };
          } else {
            const { avatarUri: _skip, ...withoutAvatar } = effectivePatch;
            void _skip;
            effectivePatch = withoutAvatar;
            showMessage(
              'Saved on this device',
              'Your new profile photo will upload automatically the next time you are online.',
            );
          }
        }
        // A Storage path passed in directly needs no extra work.
      }

      const base: UserProfile = profileRef.current ?? {
        userId,
        name: deriveNameFromUser(user),
        email: user.email ?? '',
        createdAt: Date.now(),
        lastLoginAt: Date.now(),
      };
      await persist({
        ...base,
        ...effectivePatch,
        userId,
        email: user.email ?? base.email ?? '',
      });
    },
    [persist, user, saveAvatarCache],
  );

  const clearProfile = useCallback(
    async (opts?: { clearAvatarOnly?: boolean }) => {
      setAvatarSignedUrl(null);
      await saveAvatarCache(null);
      if (opts?.clearAvatarOnly) {
        const current = profileRef.current;
        if (current) await persist({ ...current, avatarUri: undefined, avatarCacheUri: undefined });
        return;
      }
      // Full local clear (logout)
      await persist(null);
    },
    [persist, saveAvatarCache],
  );

  const avatarDisplayUri = avatarCache ? avatarCache.dataUri : avatarSignedUrl;
  const avatarSyncPending = !!avatarCache?.pending;

  const value = useMemo<UserProfileContextType>(
    () => ({
      profile,
      isProfileReady,
      avatarSignedUrl,
      avatarDisplayUri,
      avatarSyncPending,
      updateProfile,
      clearProfile,
    }),
    [profile, isProfileReady, avatarSignedUrl, avatarDisplayUri, avatarSyncPending, updateProfile, clearProfile],
  );

  return <UserProfileContext.Provider value={value}>{children}</UserProfileContext.Provider>;
}

export function useUserProfile(): UserProfileContextType {
  const ctx = useContext(UserProfileContext);
  if (!ctx) throw new Error('useUserProfile must be used within UserProfileProvider');
  return ctx;
}
