import React from 'react';
import { StyleSheet, View, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from '@/hooks/useThemeColor';
import { TAB_BAR_BASE_HEIGHT } from '@/app/(tabs)/_layout';
import { ScoreButton } from './ScoreButton';

interface ScoringPanelProps {
  onPoint: () => void;
  onRace: () => void;
  onNoPoint: () => void;
  onNext: () => void;
  onUndo: () => void;
  disabled?: boolean;
  canUndo?: boolean;
}

export function ScoringPanel({ onPoint, onRace, onNoPoint, onNext, onUndo, disabled, canUndo }: ScoringPanelProps) {
  const backgroundColor = useThemeColor({}, 'background');
  const insets = useSafeAreaInsets();
  const bottomPadding = (Platform.OS === 'ios' ? TAB_BAR_BASE_HEIGHT + insets.bottom : insets.bottom) + 8;

  return (
    <View style={[styles.container, { backgroundColor, paddingBottom: bottomPadding }]}>
      <View style={styles.row}>
        <ScoreButton label="Undo" icon="undo" onPress={onUndo} disabled={!canUndo} variant="secondary" compact />
        <ScoreButton label="Race" icon="flag" onPress={onRace} disabled={disabled} variant="warning" compact />
        <ScoreButton label="No Point" icon="close" onPress={onNoPoint} disabled={disabled} variant="secondary" compact />
        <ScoreButton label="Point" icon="check" onPress={onPoint} disabled={disabled} variant="primary" compact />
        <ScoreButton label="Next" icon="arrow-forward" onPress={onNext} disabled={disabled} variant="accent" compact />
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
