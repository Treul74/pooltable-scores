import React from 'react';
import { StyleSheet, View, Text, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from '@/hooks/useThemeColor';
import { BallChip } from './BallChip';
import * as Haptics from 'expo-haptics';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface BallStripProps {
  remainingBalls: number[];
  activeBall: number | null;
  selectedBall: number | null;
  onSelectBall: (ball: number) => void;
}

export function BallStrip({ remainingBalls, activeBall, selectedBall, onSelectBall }: BallStripProps) {
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'neutral500');
  const insets = useSafeAreaInsets();

  const targetBall = activeBall;

  const handleSelectBall = (ball: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelectBall(ball);
  };

  return (
    <View style={[styles.container, { backgroundColor, paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Text style={[styles.title, { color: textColor }]}>Live Table</Text>
          <Text style={[styles.subtitle, { color: mutedColor }]}>NUMERICAL ROTATION</Text>
        </View>
        <View style={styles.actions}>
          <MaterialIcons name="refresh" size={18} color={mutedColor} />
          <MaterialIcons name="settings" size={18} color={mutedColor} />
        </View>
      </View>

      <View style={styles.ballStripContainer}>
        {targetBall && (
          <View style={styles.targetContainer}>
            <Text style={[styles.label, { color: mutedColor }]}>TARGET</Text>
            <View style={[styles.targetBall, { borderColor: selectedBall === targetBall ? useThemeColor({}, 'primary') : useThemeColor({}, 'cardBorder') }]}>
              <BallChip number={targetBall} selected={selectedBall === targetBall} size="small" onPress={() => handleSelectBall(targetBall)} />
            </View>
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {remainingBalls.map((ball) => (
            <BallChip
              key={ball}
              number={ball}
              selected={ball === selectedBall}
              onPress={() => handleSelectBall(ball)}
              size="small"
            />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  ballStripContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingLeft: 16,
    gap: 10,
  },
  targetContainer: {
    alignItems: 'center',
    gap: 4,
  },
  targetBall: {
    borderWidth: 2,
    borderRadius: 19,
    padding: 2,
  },
  label: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  scrollContent: {
    paddingRight: 16,
    gap: 6,
  },
});
