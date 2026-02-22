import React from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useThemeColor } from '@/hooks/useThemeColor';

interface SafeScreenProps {
  children: React.ReactNode;
  /** Defaults to ['top', 'bottom']. Use ['top'] for tab screens where the tab bar handles the bottom. */
  edges?: Edge[];
  style?: ViewStyle;
}

export function SafeScreen({ children, edges = ['top', 'bottom'], style }: SafeScreenProps) {
  const backgroundColor = useThemeColor({}, 'background');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }, style]} edges={edges}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
