import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const subscribe = () => () => {};

/**
 * Web build: pages are pre-rendered as static HTML, where the user's theme is
 * unknown. Render 'light' on the server and the first client pass (so hydration
 * matches), then the real scheme.
 */
export function useColorScheme() {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  const colorScheme = useRNColorScheme();
  return isClient ? colorScheme : 'light';
}
