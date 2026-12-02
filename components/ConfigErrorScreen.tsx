import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SafeScreen } from '@/components/SafeScreen';
import { useThemeColor } from '@/hooks/useThemeColor';

/**
 * Shown instead of the app when the build is missing required settings, so a
 * misconfigured build explains itself instead of closing on launch.
 */
export function ConfigErrorScreen({ message }: { message: string }) {
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');

  return (
    <SafeScreen>
      <View style={styles.body}>
        <Text style={[styles.title, { color: text }]}>The app can&apos;t start</Text>
        <Text style={[styles.message, { color: muted }]}>{message}</Text>
        <Text style={[styles.message, { color: muted }]}>
          Please install the latest version of the app.
        </Text>
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
});
