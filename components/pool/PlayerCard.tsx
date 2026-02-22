import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import { BallChip } from './BallChip';

interface PlayerCardProps {
  name: string;
  score: number;
  position: number;
  pointChips: number[];
  raceChips: number[];
  isActive: boolean;
  isEliminated: boolean;
}

export function PlayerCard({
  name,
  score,
  pointChips,
  raceChips,
  isActive,
  isEliminated,
}: PlayerCardProps) {
  const backgroundColor = useThemeColor({}, 'cardBackground');
  const borderColor = useThemeColor({}, isActive ? 'primary' : 'cardBorder');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'neutral500');

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor,
          borderColor,
          opacity: isEliminated ? 0.5 : 1,
          borderWidth: isActive ? 2 : 0,
        },
      ]}
    >
      <View style={styles.header}>
        <Text
          style={[
            styles.name,
            {
              color: textColor,
              textDecorationLine: isEliminated ? 'line-through' : 'none',
            },
          ]}
        >
          {name}
        </Text>
      </View>

      <View style={styles.content}>
        {/* Left: Point Chips */}
        <View style={styles.chipsSection}>
          <View style={styles.chipsList}>
            {pointChips.length > 0 ? (
              pointChips.map((ball, index) => (
                <View key={`point-${index}`} style={styles.miniChip}>
                  <Text style={[styles.miniChipText, { color: textColor }]}>{ball}</Text>
                </View>
              ))
            ) : null}
          </View>
        </View>

        {/* Center: Total Score */}
        <View style={styles.scoreSection}>
          <Text style={[styles.score, { color: textColor }]}>{score}</Text>
          <Text style={[styles.totalLabel, { color: mutedColor }]}>TOTAL</Text>
        </View>

        {/* Right: Race Chips (Red) */}
        <View style={styles.chipsSection}>
          <View style={styles.chipsList}>
            {raceChips.length > 0 ? (
              raceChips.map((ball, index) => (
                <View key={`race-${index}`} style={[styles.miniChip, styles.raceChip]}>
                  <Text style={[styles.miniChipText, styles.raceChipText]}>{ball}</Text>
                </View>
              ))
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    minHeight: 72,
  },
  header: {
    marginBottom: 8,
  },
  name: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipsSection: {
    flex: 1,
    minHeight: 24,
  },
  chipsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  miniChip: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#52525b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
  },
  raceChip: {
    backgroundColor: '#ef4444',
  },
  raceChipText: {
    color: '#ffffff',
  },
  scoreSection: {
    alignItems: 'center',
    minWidth: 48,
    paddingHorizontal: 8,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  score: {
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 18,
    letterSpacing: -0.5,
  },
  totalLabel: {
    fontSize: 8,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 2,
  },
});
