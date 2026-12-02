import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * First-time app tour: whether this device has seen it, and a way to replay it.
 *
 * Bump the version suffix only when the tour changes enough that everyone
 * should see it again.
 */
const TOUR_SEEN_KEY = 'APP_TOUR_SEEN_V1';

export async function hasSeenTour(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(TOUR_SEEN_KEY)) === '1';
  } catch {
    // If storage fails, don't nag the user with the tour on every launch.
    return true;
  }
}

export async function markTourSeen(): Promise<void> {
  await AsyncStorage.setItem(TOUR_SEEN_KEY, '1').catch(() => {});
}

// ── Replay (e.g. from Settings) ──────────────────────────────────────────────

type Listener = () => void;
const listeners = new Set<Listener>();

/** Ask the mounted tour to start again from the first step. */
export function requestTour(): void {
  listeners.forEach((l) => l());
}

export function onTourRequested(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
