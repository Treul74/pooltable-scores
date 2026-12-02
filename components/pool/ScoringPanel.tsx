import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import { useTabBarOverlap } from '@/hooks/useTabBarOverlap';
import { ScoreButton } from './ScoreButton';

interface ScoringPanelProps {
  onPoint: () => void;
  onRace: () => void;
  onNoPoint: () => void;
  onUndo: () => void;
  disabled?: boolean;
  canUndo?: boolean;
}

export function ScoringPanel({ onPoint, onRace, onNoPoint, onUndo, disabled, canUndo }: ScoringPanelProps) {
  const backgroundColor = useThemeColor({}, 'background');
  // Clear of the iOS floating tab bar; on Android the tab bar already sits below.
  const bottomPadding = useTabBarOverlap() + 8;

  return (
    <View style={[styles.container, { backgroundColor, paddingBottom: bottomPadding }]}>
      <View style={styles.row}>
        <ScoreButton label="Undo" icon="undo" onPress={onUndo} disabled={!canUndo} variant="secondary" compact />
        <ScoreButton label="Race" icon="flag" onPress={onRace} disabled={disabled} variant="warning" compact />
        <ScoreButton label="No Point" icon="close" onPress={onNoPoint} disabled={disabled} variant="secondary" compact />
        <ScoreButton label="Point" icon="check" onPress={onPoint} disabled={disabled} variant="primary" compact />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 6,
  },
});
