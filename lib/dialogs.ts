import { Alert, Platform } from 'react-native';

/**
 * Cross-platform dialogs. React Native's Alert does nothing on the web
 * (react-native-web), so use these instead of Alert.alert everywhere.
 */

/** Show a message with a single OK button. */
export function showMessage(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

type ConfirmOptions = {
  title: string;
  message?: string;
  /** Label of the confirming button (native only; the web uses OK/Cancel). */
  confirmText?: string;
  cancelText?: string;
  /** Show the confirming button in red (iOS). */
  destructive?: boolean;
};

/** Ask the user to confirm. Resolves true if they confirmed. */
export function confirmAction({
  title,
  message,
  confirmText = 'OK',
  cancelText = 'Cancel',
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === 'web') {
    // The browser's box only has OK and Cancel: say what they mean when the labels differ.
    const buttons = cancelText !== 'Cancel' ? `\n\nOK = ${confirmText}, Cancel = ${cancelText}` : '';
    const text = (message ? `${title}\n\n${message}` : title) + buttons;
    return Promise.resolve(!!globalThis.confirm?.(text));
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelText, style: 'cancel', onPress: () => resolve(false) },
        { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
