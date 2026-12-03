import { isCreatingAccount, supabase } from '@/lib/supabaseClient';
import { loadRemoteSnapshot, upsertGameSettings as upsertGameSettingsRemote } from '@/lib/supabaseRepo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const GAME_SETTINGS_KEY = 'GAME_SETTINGS';

export type LastSetup = {
  startBall: number;
  endBall: number;
  /** Player names, in turn order. */
  players: string[];
  /** Saved-list ids of those players (missing in setups saved by older versions). */
  playerIds?: string[];
};

export type GameSettings = {
  confirmPenalties: boolean;
  autoResumeUnfinishedMatch: boolean;
  enableLongPressRace: boolean;
  lastSetup: LastSetup | null;
};

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  confirmPenalties: true,
  autoResumeUnfinishedMatch: true,
  enableLongPressRace: true,
  lastSetup: null,
};

type GameSettingsContextType = {
  settings: GameSettings;
  setConfirmPenalties: (v: boolean) => void;
  setAutoResumeUnfinishedMatch: (v: boolean) => void;
  setEnableLongPressRace: (v: boolean) => void;
  setLastSetup: (setup: LastSetup) => void;
};

const GameSettingsContext = createContext<GameSettingsContextType | null>(null);

export function GameSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_GAME_SETTINGS);

  useEffect(() => {
    AsyncStorage.getItem(GAME_SETTINGS_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as Partial<GameSettings>;
          setSettings((prev) => ({ ...prev, ...parsed }));
        } catch { }
      })
      .catch(() => { });
  }, []);

  const persist = useCallback((next: GameSettings) => {
    AsyncStorage.setItem(GAME_SETTINGS_KEY, JSON.stringify(next)).catch(() => { });
    void upsertGameSettingsRemote(next);
  }, []);

  // After local bootstrap, pull remote settings (if authed) and merge.
  useEffect(() => {
    let cancelled = false;

    const syncFromSupabase = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const snap = await loadRemoteSnapshot();
      if (!snap?.gameSettings) return;
      if (cancelled) return;

      setSettings((prev) => {
        const next: GameSettings = {
          ...prev,
          ...snap.gameSettings!.settings,
        };
        persist(next);
        return next;
      });
    };

    syncFromSupabase();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      if (isCreatingAccount()) return; // sign-up's temporary session: not a real sign-in
      // After the callback returns: it must not call Supabase while supabase-js holds its auth lock.
      setTimeout(() => void syncFromSupabase(), 0);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [persist]);

  const setConfirmPenalties = useCallback(
    (v: boolean) => {
      setSettings((prev) => {
        const next = { ...prev, confirmPenalties: v };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const setAutoResumeUnfinishedMatch = useCallback(
    (v: boolean) => {
      setSettings((prev) => {
        const next = { ...prev, autoResumeUnfinishedMatch: v };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const setLastSetup = useCallback(
    (setup: LastSetup) => {
      setSettings((prev) => {
        const next = { ...prev, lastSetup: setup };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const setEnableLongPressRace = useCallback(
    (v: boolean) => {
      setSettings((prev) => {
        const next = { ...prev, enableLongPressRace: v };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const value = useMemo<GameSettingsContextType>(
    () => ({
      settings,
      setConfirmPenalties,
      setAutoResumeUnfinishedMatch,
      setEnableLongPressRace,
      setLastSetup,
    }),
    [
      settings,
      setConfirmPenalties,
      setAutoResumeUnfinishedMatch,
      setEnableLongPressRace,
      setLastSetup,
    ],
  );

  return <GameSettingsContext.Provider value={value}>{children}</GameSettingsContext.Provider>;
}

export function useGameSettings(): GameSettingsContextType {
  const ctx = useContext(GameSettingsContext);
  if (!ctx) throw new Error('useGameSettings must be used within GameSettingsProvider');
  return ctx;
}
