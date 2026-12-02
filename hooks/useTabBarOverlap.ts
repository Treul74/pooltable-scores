import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { Platform } from 'react-native';

/**
 * How much of the screen the bottom tab bar covers, for padding the bottom of
 * tab screens.
 *
 * - iOS: the tab bar floats over the content (for the blur effect), so content
 *   needs its full height, which already includes the home-indicator inset.
 * - Android / web: the tab bar sits below the content and already pads itself
 *   for the navigation bar, so nothing extra is needed.
 *
 * Only call this from screens inside the (tabs) navigator.
 */
export function useTabBarOverlap(): number {
  const tabBarHeight = useBottomTabBarHeight();
  return Platform.OS === 'ios' ? tabBarHeight : 0;
}
