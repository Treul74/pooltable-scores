import { useState } from 'react';
import { Animated } from 'react-native';

/**
 * An Animated.Value created once per component.
 * React Native has its own useAnimatedValue, but react-native-web doesn't, and the
 * web build hosts the legal pages, so use this one everywhere.
 */
export function useAnimatedValue(initialValue: number): Animated.Value {
  const [value] = useState(() => new Animated.Value(initialValue));
  return value;
}
