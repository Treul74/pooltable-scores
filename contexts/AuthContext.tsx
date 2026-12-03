import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAuthApiError, type Session, type User } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  clearStoredAuthCredentials,
  isCreatingAccount,
  revokeSessionOnServer,
  setCreatingAccount,
  supabase,
} from '@/lib/supabaseClient';

/** Last signed-in user, kept so the app opens signed-in while offline. */
const CACHED_USER_KEY = 'AUTH_CACHED_USER';

type AuthContextType = {
  /** Live Supabase session. Null while offline with an expired token, or when signed out. */
  session: Session | null;
  /** Signed-in user. Stays set while offline (from the cached session), null when signed out. */
  user: User | null;
  authLoading: boolean;
  /** True when signed in from the local cache because Supabase can't be reached right now. */
  isOfflineSession: boolean;
  /** Sign in with email and password. On success the user is signed in right away. */
  signIn: (email: string, password: string) => Promise<SignInResult>;
  /**
   * Sign out of this device only: the login is removed from the device at once,
   * then the session is ended on the server. Games and history stay on the
   * device; they can only be reached by signing in again.
   */
  signOut: () => Promise<void>;
  /**
   * Create an account WITHOUT signing in. When Supabase returns a session
   * (email confirmation off), it's discarded so the user signs in themselves.
   */
  createAccount: (params: CreateAccountParams) => Promise<CreateAccountResult>;
  /**
   * Confirm a new account with the code from the "Confirm signup" email.
   * Like createAccount, it does NOT sign in: the user goes to the login screen.
   */
  verifySignUpCode: (email: string, code: string) => Promise<AuthActionResult>;
  /** Email a fresh sign-up code (Supabase allows one every 60 seconds). */
  resendSignUpCode: (email: string) => Promise<AuthActionResult>;
};

export type CreateAccountParams = { email: string; password: string; displayName: string };
export type CreateAccountResult =
  | { ok: true; needsEmailConfirmation: boolean }
  | { ok: false; error: string };
export type AuthActionResult = { ok: true } | { ok: false; error: string };
/** code is Supabase's error code (e.g. invalid_credentials, email_not_confirmed). */
export type SignInResult = { ok: true } | { ok: false; error: string; code?: string };

/** Turn Supabase auth errors into short, user-facing messages. */
function friendlyAuthError(error: { message: string; code?: string; status?: number }): string {
  switch (error.code) {
    case 'otp_expired':
      return 'That code is wrong or has expired. Check the latest email or send a new code.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'email_exists':
    case 'user_already_exists':
      return 'This email is already registered.';
    default:
      return error.message || 'Something went wrong. Please try again.';
  }
}

const AuthContext = createContext<AuthContextType | null>(null);

/**
 * Sign-up and code verification both hand back a session. Use it once to make
 * sure the profile row has the name and email (the on_auth_user_created trigger
 * creates the row), then throw it away so the user signs in themselves.
 * Callers must have setCreatingAccount(true) so no screen reacts to the session.
 */
async function saveProfileAndDropSession(userId: string, email: string, displayName: string) {
  const row: { user_id: string; email: string; name?: string } = { user_id: userId, email };
  if (displayName.trim()) row.name = displayName.trim();
  const { error: profileError } = await supabase.from('user_profiles').upsert(row);
  if (profileError) console.error('Error creating user profile:', profileError);

  // Drop the temporary session: from the device first, then on the server.
  const { data } = await supabase.auth.getSession();
  await clearStoredAuthCredentials();
  if (data.session) void revokeSessionOnServer(data.session.access_token);
}

async function readCachedUser(): Promise<User | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return parsed && typeof parsed.id === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user: User | null): void {
  const op = user
    ? AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(user))
    : AsyncStorage.removeItem(CACHED_USER_KEY);
  op.catch(() => { });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [cachedUser, setCachedUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  /**
   * True after signing out until the next sign-in. A token refresh that was
   * already running when the user signed out can still save its session;
   * the auth listener drops it instead of signing the user back in.
   */
  const signedOutRef = useRef(false);
  const sessionRef = useRef<Session | null>(null);

  const applySession = useCallback((next: Session | null) => {
    sessionRef.current = next;
    setSession(next);
    if (next?.user) {
      setCachedUser(next.user);
      writeCachedUser(next.user);
    }
  }, []);

  const forgetUser = useCallback(() => {
    sessionRef.current = null;
    setSession(null);
    setCachedUser(null);
    writeCachedUser(null);
  }, []);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      const cached = await readCachedUser();
      if (!mounted) return;
      if (cached) setCachedUser(cached);

      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted) return;

        if (data.session) {
          applySession(data.session);
        } else if (!error) {
          // Nothing stored: genuinely signed out.
          forgetUser();
        } else if (isAuthApiError(error)) {
          // The server rejected the stored refresh token (revoked / user deleted).
          forgetUser();
        }
        // Any other error (network unreachable) keeps the cached user: offline mode.
        // Supabase keeps the stored tokens and refreshes them once it's reachable again.
      } catch {
        // Unexpected failure: keep the cached user so the app still opens offline.
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };

    void bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      // Keep this callback synchronous: supabase-js waits for it while holding its
      // auth lock, so awaiting another Supabase call here can freeze sign-in.
      if (!mounted) return;
      // Sign-up's temporary session is ignored, so the app never flashes into the signed-in screens.
      if (isCreatingAccount() && event !== 'SIGNED_OUT') return;
      // A refresh finishing after sign-out must not sign the user back in.
      if (signedOutRef.current && event !== 'SIGNED_IN') {
        if (next) void clearStoredAuthCredentials();
        return;
      }
      if (event === 'SIGNED_OUT') {
        forgetUser();
      } else if (next) {
        applySession(next); // SIGNED_IN, TOKEN_REFRESHED (e.g. back online), USER_UPDATED
      }
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [applySession, forgetUser]);

  const signIn = useCallback(async (email: string, password: string): Promise<SignInResult> => {
    signedOutRef.current = false;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, error: friendlyAuthError(error), code: error.code };
      if (!data.session) return { ok: false, error: 'Sign-in did not complete. Please try again.' };
      // Set the user here rather than waiting for the auth listener, so the app
      // opens as soon as sign-in returns.
      applySession(data.session);
      setAuthLoading(false);
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not reach the server. Check your connection and try again.' };
    }
  }, [applySession]);

  const signOut = useCallback(async () => {
    signedOutRef.current = true;
    const accessToken = sessionRef.current?.access_token;

    // 1. Remove the login from this device. The app switches to the sign-in
    //    screen at once, online or offline.
    forgetUser();
    await clearStoredAuthCredentials();
    await AsyncStorage.removeItem(CACHED_USER_KEY).catch(() => { });

    // 2. End this session on the server (other devices stay signed in). Not
    //    awaited: it can't affect this device any more, so it may be slow or fail.
    if (accessToken) void revokeSessionOnServer(accessToken);
  }, [forgetUser]);

  const createAccount = useCallback(async ({ email, password, displayName }: CreateAccountParams): Promise<CreateAccountResult> => {
    setCreatingAccount(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });

      if (error) {
        const taken = error.message.includes('already registered') || error.status === 422;
        return { ok: false, error: taken ? 'This email is already registered.' : friendlyAuthError(error) };
      }

      // With email confirmation on, Supabase hides whether an email is taken: an
      // already-confirmed address comes back as a user with no identities.
      if (data.user && !data.session && data.user.identities?.length === 0) {
        return { ok: false, error: 'This email is already registered. Sign in instead.' };
      }

      if (data.session && data.user) {
        await saveProfileAndDropSession(data.user.id, email, displayName);
      }

      return { ok: true, needsEmailConfirmation: !data.session };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'An unexpected error occurred.' };
    } finally {
      setCreatingAccount(false);
    }
  }, []);

  const verifySignUpCode = useCallback(async (email: string, code: string): Promise<AuthActionResult> => {
    setCreatingAccount(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) return { ok: false, error: friendlyAuthError(error) };

      if (data.user) {
        const name = typeof data.user.user_metadata?.display_name === 'string'
          ? data.user.user_metadata.display_name
          : '';
        await saveProfileAndDropSession(data.user.id, email, name);
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'An unexpected error occurred.' };
    } finally {
      setCreatingAccount(false);
    }
  }, []);

  const resendSignUpCode = useCallback(async (email: string): Promise<AuthActionResult> => {
    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email });
      return error ? { ok: false, error: friendlyAuthError(error) } : { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'An unexpected error occurred.' };
    }
  }, []);

  const user = session?.user ?? cachedUser;

  const value = useMemo<AuthContextType>(
    () => ({
      session,
      user,
      authLoading,
      isOfflineSession: !!user && !session,
      signIn,
      signOut,
      createAccount,
      verifySignUpCode,
      resendSignUpCode,
    }),
    [session, user, authLoading, signIn, signOut, createAccount, verifySignUpCode, resendSignUpCode],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
