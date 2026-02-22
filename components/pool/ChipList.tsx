import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BallChip } from './BallChip';

interface ChipListProps {
  balls: number[];
  selectedBall: number | null;
  pottedBalls?: number[];
  onSelectBall: (ball: number) => void;
}

export function ChipList({ balls, selectedBall, pottedBalls = [], onSelectBall }: ChipListProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {balls.map((ball) => {
        const isPotted = pottedBalls.includes(ball);
        return (
          <View key={ball} style={styles.chipWrapper}>
            <BallChip
              number={ball}
              selected={ball === selectedBall && !isPotted}
              potted={isPotted}
              onPress={isPotted ? undefined : () => onSelectBall(ball)}
              size="medium"
            />
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    gap: 12,
    alignItems: 'center',
  },
  chipWrapper: {
    marginRight: 4,
  },
});
