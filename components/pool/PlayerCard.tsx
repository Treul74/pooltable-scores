import { useThemeColor } from '@/hooks/useThemeColor';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface PlayerCardProps {
  name: string;
  score: number;
  position: number;
  pointChips: number[];
  raceChips: number[];
  noPointChips: number[];
  isActive: boolean;
  isEliminated: boolean;
  /** When provided, card becomes pressable (manual selection mode). */
  onPress?: () => void;
  onLongPress?: () => void;
}

export function PlayerCard({
  name,
  score,
  pointChips,
  raceChips,
  noPointChips,
  isActive,
  isEliminated,
  onPress,
  onLongPress,
}: PlayerCardProps) {
  const backgroundColor = useThemeColor({}, 'cardBackground');
  const primaryColor = useThemeColor({}, 'primary');
  const borderColor = useThemeColor({}, isActive ? 'primary' : 'cardBorder');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'neutral500');

  const isSelectable = !!onPress && !isEliminated;

  const content = (
    <View
      style={[
        styles.container,
        {
          backgroundColor,
          borderColor,
          opacity: isEliminated ? 0.5 : 1,
          borderWidth: isActive ? 2 : isSelectable ? 1 : 0,
        },
        isActive && isSelectable && {
          shadowColor: primaryColor,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.55,
          shadowRadius: 8,
          elevation: 6,
        },
      ]}
    >
      <View style={styles.header}>
        <Text
          style={[
            styles.name,
            {
              color: isActive && isSelectable ? primaryColor : textColor,
              textDecorationLine: isEliminated ? 'line-through' : 'none',
              fontWeight: isActive && isSelectable ? '800' : '700',
            },
          ]}
        >
          {name}
        </Text>
        {isSelectable && (
          <View
            style={[
              styles.activePip,
              {
                backgroundColor: isActive ? primaryColor : borderColor,
                opacity: isActive ? 1 : 0.3,
              },
            ]}
          />
        )}
      </View>

      <View style={styles.content}>
        {/* Left: Point Chips + No Point Chips */}
        <View style={styles.chipsSection}>
          <View style={styles.chipsList}>
            {pointChips.map((ball, index) => (
              <View key={`point-${index}`} style={styles.miniChip}>
                <Text style={[styles.miniChipText, { color: textColor }]}>{ball}</Text>
              </View>
            ))}
            {noPointChips.map((ball, index) => (
              <View key={`nop-${index}`} style={[styles.miniChip, styles.noPointChip]}>
                <Text style={[styles.miniChipText, styles.noPointChipText]}>{ball}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Center: Total Score */}
        <View style={styles.scoreSection}>
          <Text style={[styles.score, { color: textColor }]}>{score}</Text>
          <Text style={[styles.totalLabel, { color: mutedColor }]}>TOTAL</Text>
        </View>

        {/* Right: Race Chips */}
        <View style={styles.chipsSection}>
          <View style={styles.chipsList}>
            {raceChips.map((ball, index) => (
              <View key={`race-${index}`} style={[styles.miniChip, styles.raceChip]}>
                <Text style={[styles.miniChipText, styles.raceChipText]}>{ball}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );

  if (isSelectable) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={500}
        android_ripple={{ color: primaryColor + '22' }}
        style={({ pressed }) => [{ opacity: pressed ? 0.82 : 1 }]}
      >
        {content}
      </Pressable>
    );
  }

  return content;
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.2,
    flex: 1,
  },
  activePip: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginLeft: 6,
    flexShrink: 0,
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
  noPointChip: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#ef4444',
  },
  noPointChipText: {
    color: '#ef4444',
    textDecorationLine: 'line-through',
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
