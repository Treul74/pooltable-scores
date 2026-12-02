import React, { useMemo } from 'react';
import { Modal, type ModalProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Modal that always draws edge-to-edge (under the status bar and the navigation
 * bar), on Android as on iOS. Pair it with `useSafeOverlayPadding` (or the
 * insets) so content never sits under the battery/network icons, the notch, or
 * the gesture / 3-button navigation bar.
 */
export function SafeModal(props: ModalProps) {
  return <Modal statusBarTranslucent navigationBarTranslucent {...props} />;
}

/**
 * Padding for a modal's full-screen overlay: keeps its content clear of the
 * system bars (plus `base` px of breathing room) while the dimmed backdrop still
 * covers the whole screen.
 */
export function useSafeOverlayPadding(base = 0): ViewStyle {
  const insets = useSafeAreaInsets();
  return useMemo(
    () => ({
      paddingTop: insets.top + base,
      paddingBottom: insets.bottom + base,
      paddingLeft: insets.left + base,
      paddingRight: insets.right + base,
    }),
    [insets.top, insets.bottom, insets.left, insets.right, base],
  );
}
