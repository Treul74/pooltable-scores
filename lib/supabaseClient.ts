import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';

const extra = Constants.expoConfig?.extra;
const supabaseUrl = extra?.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey =
  extra?.SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Set when the build has no Supabase settings. The root layout shows it instead
 * of the app: throwing here would close a release build with no message.
 */
export const supabaseConfigError: string | null =
  supabaseUrl && supabaseKey
    ? null
    : 'This build is missing its server settings (EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY).';
if (supabaseConfigError) console.error(`[supabase] ${supabaseConfigError}`);

const isServer = Platform.OS === 'web' && typeof window === 'undefined';

/**
 * AsyncStorage key holding the Supabase session (access + refresh token).
 * Fixed so sign-out can always wipe it, even when the server can't be reached.
 */
export const AUTH_STORAGE_KEY = 'pool-tablescore.auth';

// With settings missing, a placeholder keeps imports from crashing. The root layout
// shows supabaseConfigError instead of the app; any request to it simply fails.
export const supabase = createClient(supabaseUrl || 'https://not-configured.invalid', supabaseKey || 'missing', {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    storageKey: AUTH_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * True while an account is being created. Sign-up can briefly return a session
 * (email confirmation off) that is thrown away right after, so auth listeners
 * must ignore sign-in events while this is set.
 */
let creatingAccount = false;
export const isCreatingAccount = () => creatingAccount;
export const setCreatingAccount = (value: boolean) => {
  creatingAccount = value;
};

/**
 * Remove every stored login credential from this device. supabase.auth.signOut()
 * skips this when it can't reach the server, so we always do it ourselves.
 */
export async function clearStoredAuthCredentials(): Promise<void> {
  if (isServer) return;
  try {
    const keys = await AsyncStorage.getAllKeys();
    const authKeys = keys.filter(
      (k) => k.startsWith(AUTH_STORAGE_KEY) || (k.startsWith('sb-') && k.includes('-auth-token')),
    );
    if (authKeys.length) await AsyncStorage.multiRemove(authKeys);
  } catch (e) {
    console.warn('[supabaseClient] clearStoredAuthCredentials error', e);
  }
}

const REVOKE_TIMEOUT_MS = 5000;

/**
 * End one session on the server (scope "local": other devices stay signed in).
 * Called directly instead of through supabase.auth.signOut(), which only removes
 * the session from the device after the server answers: a slow answer could then
 * remove a session the user has signed in with since. Never throws.
 */
export async function revokeSessionOnServer(accessToken: string): Promise<void> {
  if (supabaseConfigError) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REVOKE_TIMEOUT_MS);
  try {
    await fetch(`${supabaseUrl}/auth/v1/logout?scope=local`, {
      method: 'POST',
      headers: { apikey: supabaseKey as string, Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    });
  } catch {
    // Offline or slow: the session is already gone from this device.
  } finally {
    clearTimeout(timer);
  }
}

// Native apps: only refresh tokens while the app is in the foreground (Supabase's
// recommended React Native setup). The browser handles this itself on web.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
