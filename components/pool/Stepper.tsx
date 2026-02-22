import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface StepperProps {
  value: number;
  onIncrement: () => void;
  onDecrement: () => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export function Stepper({ value, onIncrement, onDecrement, min, max, disabled }: StepperProps) {
  const backgroundColor = useThemeColor({}, 'cardBackground');
  const textColor = useThemeColor({}, 'text');
  const disabledColor = useThemeColor({}, 'neutral400');

  const canDecrement = !disabled && (min === undefined || value > min);
  const canIncrement = !disabled && (max === undefined || value < max);

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={onDecrement}
        disabled={!canDecrement}
        style={[
          styles.button,
          {
            backgroundColor: 'transparent',
            opacity: canDecrement ? 1 : 0.3,
          },
        ]}
        activeOpacity={0.96}
      >
        <MaterialIcons name="remove" size={20} color={canDecrement ? textColor : disabledColor} />
      </TouchableOpacity>

      <View
        style={[
          styles.valueContainer,
          {
            backgroundColor,
          },
        ]}
      >
        <Text style={[styles.value, { color: textColor }]}>{value}</Text>
      </View>

      <TouchableOpacity
        onPress={onIncrement}
        disabled={!canIncrement}
        style={[
          styles.button,
          {
            backgroundColor: 'transparent',
            opacity: canIncrement ? 1 : 0.3,
          },
        ]}
        activeOpacity={0.96}
      >
        <MaterialIcons name="add" size={20} color={canIncrement ? textColor : disabledColor} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  button: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  valueContainer: {
    minWidth: 56,
    height: 40,
    borderRadius: 20,
    borderWidth: 0,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  value: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
});
