import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import * as Haptics from 'expo-haptics';

interface BallChipProps {
  number: number;
  selected?: boolean;
  potted?: boolean;
  race?: boolean;
  noPoint?: boolean;
  onPress?: () => void;
  size?: 'small' | 'medium' | 'large';
}

export function BallChip({ number, selected, potted, race, noPoint, onPress, size = 'medium' }: BallChipProps) {
  const defaultBg = useThemeColor(
    {},
    selected ? 'ballSelected' : potted ? 'ballPotted' : race ? 'ballRace' : 'ballDefault'
  );
  const dangerColor = useThemeColor({}, 'danger');
  const defaultTextColor = useThemeColor({}, selected || potted || race ? 'background' : 'text');
  const primaryColor = useThemeColor({}, 'primary');

  const backgroundColor = noPoint ? 'transparent' : defaultBg;
  const textColor = noPoint ? dangerColor : defaultTextColor;
  const borderColor = noPoint ? dangerColor : selected ? primaryColor : 'transparent';

  const sizeMap = {
    small: 34,
    medium: 38,
    large: 48,
  };

  const fontSizeMap = {
    small: 13,
    medium: 14,
    large: 18,
  };

  const diameter = sizeMap[size];
  const fontSize = fontSizeMap[size];

  const Component = onPress ? TouchableOpacity : View;

  const handlePress = () => {
    if (onPress) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onPress();
    }
  };

  return (
    <Component
      onPress={handlePress}
      style={[
        styles.container,
        {
          backgroundColor,
          borderColor: noPoint || selected ? borderColor : 'transparent',
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          shadowColor: selected ? borderColor : 'transparent',
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: selected ? 0.4 : 0,
          shadowRadius: selected ? 4 : 0,
          elevation: selected ? 3 : 0,
        },
      ]}
      activeOpacity={0.96}
    >
      <Text style={[styles.number, { color: textColor, fontSize, textDecorationLine: noPoint ? 'line-through' : 'none' }]}>{number}</Text>
    </Component>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  number: {
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});
