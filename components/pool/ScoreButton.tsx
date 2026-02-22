import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';

interface ScoreButtonProps {
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'warning' | 'accent';
  compact?: boolean;
}

export function ScoreButton({ label, icon, onPress, disabled, variant = 'primary', compact = false }: ScoreButtonProps) {
  const primaryColor = useThemeColor({}, 'primary');
  const accentColor = useThemeColor({}, 'accent');
  const dangerColor = useThemeColor({}, 'danger');
  const warningColor = useThemeColor({}, 'warning');
  const cardBackground = useThemeColor({}, 'cardBackground');
  const textColor = useThemeColor({}, 'text');

  const getBackgroundColor = () => {
    switch (variant) {
      case 'primary':
        return primaryColor;
      case 'accent':
        return accentColor;
      case 'danger':
        return dangerColor;
      case 'warning':
        return warningColor;
      case 'secondary':
        return cardBackground;
      default:
        return primaryColor;
    }
  };

  const getTextColor = () => {
    return variant === 'secondary' ? textColor : '#ffffff';
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPress();
  };

  if (compact) {
    return (
      <TouchableOpacity
        onPress={handlePress}
        disabled={disabled}
        style={[
          styles.compactButton,
          {
            backgroundColor: getBackgroundColor(),
            opacity: disabled ? 0.4 : 1,
          },
        ]}
        activeOpacity={0.96}
      >
        <MaterialIcons name={icon} size={16} color={getTextColor()} />
        <Text style={[styles.compactLabel, { color: getTextColor() }]}>{label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled}
      style={[
        styles.button,
        {
          backgroundColor: getBackgroundColor(),
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      activeOpacity={0.96}
    >
      <MaterialIcons name={icon} size={20} color={getTextColor()} />
      <Text style={[styles.label, { color: getTextColor() }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    minHeight: 48,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  compactButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 10,
    minHeight: 56,
  },
  compactLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
