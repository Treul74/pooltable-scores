import React, { useEffect, useRef } from 'react';
import { AppState, AppStateStatus, LogBox, Platform } from 'react-native';

import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { useFonts } from 'expo-font';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppSideMenu } from '@/components/navigation/AppSideMenu';
import { ConfigErrorScreen } from '@/components/ConfigErrorScreen';
import { SplashView } from '@/components/SplashView';
import { supabaseConfigError } from '@/lib/supabaseClient';
import { AppDataProvider, useAppData } from '@/contexts/AppDataContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { GameProvider, useGame } from '@/contexts/GameContext';
import { GameSettingsProvider, useGameSettings } from '@/contexts/GameSettingsContext';
import { HistoryProvider } from '@/contexts/HistoryContext';
import { buildArchivedMatch } from '@/engine/history';
import { MenuProvider } from '@/contexts/MenuContext';
import { UserProfileProvider } from '@/contexts/UserProfileContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { STORAGE_SCHEMA_VERSION, type ActiveMatchDTO, type ArchiveMatchEntry } from '@/storage/types';

LogBox.ignoreLogs(['"shadow*" style props are deprecated. Use "boxShadow".']);

function PersistenceWatcher() {
  const { onPersist, match, setup, matchId, isConcluded } = useGame();
  const { setActiveMatch, addArchivedMatch, clearActiveMatch } = useAppData();

  const hasArchivedRef = useRef<string | null>(null);

  // Always holds the most recent DTO so we can flush immediately on AppState change.
  const latestDTORef = useRef<ActiveMatchDTO | null>(null);

  // ── Debounced autosave: subscribes to every replay-driven state change ──────
  useEffect(() => {
    return onPersist((dto: ActiveMatchDTO | null) => {
      latestDTORef.current = dto;
      setActiveMatch(dto);
    });
  }, [onPersist, setActiveMatch]);

  // ── AppState listener: immediate flush on background / inactive ─────────────
  useEffect(() => {
    const appStateRef = { current: AppState.currentState };

    const handleAppStateChange = (nextState: AppStateStatus) => {
      const wasActive = appStateRef.current === 'active';
      const goingAway = nextState === 'background' || nextState === 'inactive';

      if (wasActive && goingAway) {
        const dto = latestDTORef.current;
        // dto is null once a game is concluded, so a finished-but-unconfirmed game is saved too.
        if (dto && dto.logs.length > 0) {
          // Bypass debounce — write immediately before the OS suspends us.
          setActiveMatch(dto);
        }
      }

      appStateRef.current = nextState;
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);

    // Android-only: memory pressure → immediate save.
    let memorySub: ReturnType<typeof AppState.addEventListener> | null = null;
    if (Platform.OS === 'android') {
      memorySub = AppState.addEventListener('memoryWarning' as any, () => {
        const dto = latestDTORef.current;
        if (dto && dto.logs.length > 0) {
          setActiveMatch(dto);
        }
      });
    }

    return () => {
      sub.remove();
      memorySub?.remove();
    };
  }, [setActiveMatch]);

  // Match completion flow: runs once the user confirms the result (isConcluded).
  // A game that merely reached its end can still be corrected and isn't archived yet.
  useEffect(() => {
    if (!isConcluded) {
      // Re-opened (or not yet confirmed): allow archiving again on the next confirmation.
      if (hasArchivedRef.current === matchId) hasArchivedRef.current = null;
      return;
    }
    if (!match || !setup || !matchId) return;
    if (hasArchivedRef.current === matchId) return;

    const result = buildArchivedMatch(matchId, setup, match);
    if (!result) return;
    hasArchivedRef.current = matchId;

    const entry: ArchiveMatchEntry = {
      ...result,
      schemaVersion: STORAGE_SCHEMA_VERSION,
      isCompleted: true,
      synced: false,
    };
    // Saves the game to History, updates player stats and uploads it.
    void addArchivedMatch(entry);
    clearActiveMatch();
  }, [isConcluded, match?.isGameOver, matchId]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

/**
 * With "Auto Resume" on, reopens the saved unfinished game once per launch
 * (including a finished game whose winner wasn't confirmed yet). With it off,
 * the Live tab offers to resume instead.
 */
function AutoResume() {
  const { activeMatch } = useAppData();
  const { hydrateMatch, match } = useGame();
  const { settings } = useGameSettings();
  const resumedRef = useRef(false);

  useEffect(() => {
    if (resumedRef.current || !settings.autoResumeUnfinishedMatch || !activeMatch || match) return;
    resumedRef.current = true;
    hydrateMatch(activeMatch);
    router.push('/');
  }, [settings.autoResumeUnfinishedMatch, activeMatch, match, hydrateMatch]);

  return null;
}

const PUBLIC_ROUTES = new Set(['privacy', 'terms', 'delete-account']);

function AuthGuard() {
  // `user` (not `session`) so an offline, signed-in user isn't sent to sign-in.
  const { user, authLoading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (authLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    // Legal pages must be reachable while signed out (sign-up links + public web URLs for Google Play).
    const isPublicPage = PUBLIC_ROUTES.has(segments[0] ?? '');
    if (isPublicPage) return;

    if (!user && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (user && inAuthGroup) {
      router.replace('/');
    }
  }, [user, authLoading, segments]);

  return null;
}

function BootstrappedProviders({ children }: { children: React.ReactNode }) {
  const { isBootstrapped } = useAppData();
  if (!isBootstrapped) return <SplashView />;
  return (
    <GameProvider>
      <HistoryProvider>
        <AuthProvider>
          <UserProfileProvider>
            <MenuProvider>
              <PersistenceWatcher />
              <AutoResume />
              {children}
              <AppSideMenu />
            </MenuProvider>
          </UserProfileProvider>
        </AuthProvider>
      </HistoryProvider>
    </GameProvider>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  if (supabaseConfigError) {
    return (
      <SafeAreaProvider>
        <ConfigErrorScreen message={supabaseConfigError} />
      </SafeAreaProvider>
    );
  }

  if (!loaded) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <SplashView />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppDataProvider>
            <GameSettingsProvider>
              <BootstrappedProviders>
                <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                  <Stack>
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                    <Stack.Screen name="settings" options={{ headerShown: false }} />
                    <Stack.Screen name="profile" options={{ headerShown: false }} />
                    <Stack.Screen name="players" options={{ headerShown: false }} />
                    <Stack.Screen name="about" options={{ headerShown: false }} />
                    <Stack.Screen name="privacy" options={{ headerShown: false, title: 'Privacy Policy' }} />
                    <Stack.Screen name="terms" options={{ headerShown: false, title: 'Terms & Conditions' }} />
                    <Stack.Screen name="delete-account" options={{ headerShown: false, title: 'Delete Account' }} />
                    <Stack.Screen name="+not-found" />
                  </Stack>
                  <StatusBar style="auto" />
                  <AuthGuard />
                </ThemeProvider>
              </BootstrappedProviders>
            </GameSettingsProvider>
        </AppDataProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
