import React, { useRef, useState } from 'react';
import { StyleSheet, View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarOverlap } from '@/hooks/useTabBarOverlap';
import { useThemeColor } from '@/hooks/useThemeColor';
import { Stepper } from './Stepper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useGameSettings } from '@/contexts/GameSettingsContext';

interface GameSetupProps {
  onStartGame: (startBall: number, endBall: number, playerNames: string[]) => void;
}

export function GameSetup({ onStartGame }: GameSetupProps) {
  const { settings, setLastSetup } = useGameSettings();
  const saved = settings.lastSetup;

  const [startBall, setStartBall] = useState(saved?.startBall ?? 5);
  const [endBall, setEndBall] = useState(saved?.endBall ?? 15);
  const [playerName, setPlayerName] = useState('');
  const [players, setPlayers] = useState<string[]>(saved?.players ?? []);
  const [inputFocused, setInputFocused] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const insets = useSafeAreaInsets();
  // The START GAME footer must sit above the iOS floating tab bar.
  const tabBarOverlap = useTabBarOverlap();

  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const cardBackground = useThemeColor({}, 'cardBackground');
  const borderColor = useThemeColor({}, 'cardBorder');
  const primaryColor = useThemeColor({}, 'primary');
  const mutedColor = useThemeColor({}, 'neutral500');

  const handleAddPlayer = () => {
    const trimmedName = playerName.trim();
    if (trimmedName === '') {
      inputRef.current?.focus();
      return;
    }

    const isDuplicate = players.some(p => p.toLowerCase() === trimmedName.toLowerCase());
    if (isDuplicate) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      inputRef.current?.focus();
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlayers(prev => [...prev, trimmedName]);
    setPlayerName('');
    inputRef.current?.focus();
  };

  const handleRemovePlayer = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPlayers(players.filter((_, i) => i !== index));
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newPlayers = [...players];
    [newPlayers[index - 1], newPlayers[index]] = [newPlayers[index], newPlayers[index - 1]];
    setPlayers(newPlayers);
  };

  const handleMoveDown = (index: number) => {
    if (index === players.length - 1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newPlayers = [...players];
    [newPlayers[index], newPlayers[index + 1]] = [newPlayers[index + 1], newPlayers[index]];
    setPlayers(newPlayers);
  };

  const handleStartGame = () => {
    if (players.length < 2) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLastSetup({ startBall, endBall, players });
    onStartGame(startBall, endBall, players);
  };

  const handleIncrementStart = () => {
    if (startBall < endBall - 1) {
      setStartBall(startBall + 1);
    }
  };

  const handleDecrementStart = () => {
    if (startBall > 1) {
      setStartBall(startBall - 1);
    }
  };

  const handleIncrementEnd = () => {
    if (endBall < 15) {
      setEndBall(endBall + 1);
    }
  };

  const handleDecrementEnd = () => {
    if (endBall > startBall + 1) {
      setEndBall(endBall - 1);
    }
  };

  const handleResetSetup = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStartBall(5);
    setEndBall(15);
    setPlayers([]);
    setPlayerName('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor }]}
    >
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16, paddingBottom: 120 + tabBarOverlap }]}>
        <View style={styles.headerContainer}>
          <View>
            <Text style={[styles.title, { color: textColor }]}>SETUP MATCH</Text>
            <Text style={[styles.subtitle, { color: mutedColor }]}>Configure Rules & Players</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: mutedColor }]}>BALL RANGE</Text>
          <View style={styles.ballRangeContainer}>
            <View style={styles.stepperGroup}>
              <Stepper
                value={startBall}
                onIncrement={handleIncrementStart}
                onDecrement={handleDecrementStart}
                min={1}
                max={endBall - 1}
              />
              <Text style={[styles.label, { color: mutedColor }]}>START BALL</Text>
            </View>
            <View style={styles.stepperGroup}>
              <Stepper
                value={endBall}
                onIncrement={handleIncrementEnd}
                onDecrement={handleDecrementEnd}
                min={startBall + 1}
                max={15}
              />
              <Text style={[styles.label, { color: mutedColor }]}>END BALL</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: mutedColor }]}>LINEUP</Text>
          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: cardBackground,
                borderWidth: 1.5,
                borderColor: inputFocused ? primaryColor : borderColor,
              },
            ]}
          >
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: textColor }]}
              placeholder="Enter New Player's Name"
              placeholderTextColor={mutedColor}
              value={playerName}
              onChangeText={setPlayerName}
              onSubmitEditing={handleAddPlayer}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              returnKeyType="done"
              blurOnSubmit={false}
              underlineColorAndroid="transparent"
            />
            <TouchableOpacity onPress={handleAddPlayer} style={[styles.addButton, { backgroundColor: primaryColor }]}>
              <MaterialIcons name="person-add" size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {players.length > 0 && (
            <View style={styles.playerList}>
              {players.map((player, index) => (
                <View
                  key={index}
                  style={[styles.playerCard, { backgroundColor: cardBackground, borderColor }]}
                >
                  <View style={styles.positionBadge}>
                    <Text style={[styles.positionText, { color: primaryColor }]}>#{index + 1}</Text>
                  </View>
                  <Text style={[styles.playerName, { color: textColor }]}>{player}</Text>
                  <View style={styles.playerActions}>
                    <TouchableOpacity
                      onPress={() => handleMoveUp(index)}
                      disabled={index === 0}
                      style={[styles.actionButton, { opacity: index === 0 ? 0.3 : 1 }]}
                    >
                      <MaterialIcons name="keyboard-arrow-up" size={18} color={mutedColor} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleMoveDown(index)}
                      disabled={index === players.length - 1}
                      style={[styles.actionButton, { opacity: index === players.length - 1 ? 0.3 : 1 }]}
                    >
                      <MaterialIcons name="keyboard-arrow-down" size={18} color={mutedColor} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleRemovePlayer(index)}
                      style={styles.actionButton}
                    >
                      <MaterialIcons name="close" size={18} color={mutedColor} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: tabBarOverlap + 12 }]}>
        <TouchableOpacity
          onPress={handleStartGame}
          disabled={players.length < 2}
          style={[
            styles.startButton,
            {
              backgroundColor: primaryColor,
              opacity: players.length < 2 ? 0.5 : 1,
            },
          ]}
          activeOpacity={0.8}
        >
          <MaterialIcons name="play-arrow" size={18} color="#ffffff" />
          <Text style={styles.startButtonText}>START GAME</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          onPress={handleResetSetup}
          style={[styles.resetButton, { borderColor }]}
          activeOpacity={0.8}
        >
          <Text style={[styles.resetButtonText, { color: mutedColor }]}>RESET SETUP</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 9,
    fontWeight: '700',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  ballRangeContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  stepperGroup: {
    flex: 1,
    gap: 6,
  },
  label: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 4,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 10,
    borderWidth: 0,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    ...(Platform.OS === 'web' ? {
      outlineStyle: 'none',
      outlineWidth: 0,
      outlineColor: 'transparent',
      boxShadow: 'none',
      borderStyle: 'none',
      appearance: 'none',
      WebkitAppearance: 'none',
    } as object : {}),
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerList: {
    marginTop: 12,
    gap: 8,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
  },
  positionBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  positionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  playerName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  playerActions: {
    flexDirection: 'row',
    gap: 2,
  },
  actionButton: {
    padding: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    gap: 8,
  },
  startButton: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  resetButton: {
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    borderWidth: 1,
  },
  resetButtonText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
