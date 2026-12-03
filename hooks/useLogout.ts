import { router } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { confirmAction } from '@/lib/dialogs';

/**
 * Log out of this device, like most apps: the login is removed and the app
 * returns to the sign-in screen. Games, history and settings stay saved on the
 * device but can only be reached by signing in again. If a different account
 * signs in on this device, AppDataContext removes the previous account's data.
 * Clearing the app's storage in Android settings removes everything.
 */
export function useLogout() {
  const { signOut } = useAuth();
  const { closeMatchKeepSaved } = useGame();

  /** Ask first (unless confirm is false), then log out. Returns false if cancelled. */
  return useCallback(
    async ({ confirm = true }: { confirm?: boolean } = {}): Promise<boolean> => {
      if (confirm) {
        const confirmed = await confirmAction({
          title: 'Log out?',
          message: 'You will need your password to sign in again.',
          confirmText: 'Log out',
          destructive: true,
        });
        if (!confirmed) return false;
      }
      closeMatchKeepSaved(); // the unfinished game stays saved for next time
      await signOut();
      router.replace('/(auth)/sign-in');
      return true;
    },
    [signOut, closeMatchKeepSaved],
  );
}
