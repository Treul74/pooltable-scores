import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarOverlap } from '@/hooks/useTabBarOverlap';
import { useThemeColor } from '@/hooks/useThemeColor';
import { Stepper } from './Stepper';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useAppData } from '@/contexts/AppDataContext';
import { useGameSettings } from '@/contexts/GameSettingsContext';
import { playerKey } from '@/engine/history';
import {
  cleanName,
  findPlayerByName,
  sortPlayersForPicking,
  type LineupEntry,
  type MatchPlayer,
} from '@/engine/players';
import { confirmAction } from '@/lib/dialogs';

/** How many saved players to suggest at once. */
const MAX_SUGGESTIONS = 12;

interface GameSetupProps {
  onStartGame: (startBall: number, endBall: number, players: MatchPlayer[]) => void;
}

export function GameSetup({ onStartGame }: GameSetupProps) {
  const { settings, setLastSetup } = useGameSettings();
  const { playerProfiles, registerLineup } = useAppData();
  const saved = settings.lastSetup;

  const [startBall, setStartBall] = useState(saved?.startBall ?? 5);
  const [endBall, setEndBall] = useState(saved?.endBall ?? 15);
  const [playerName, setPlayerName] = useState('');
  const [lineup, setLineup] = useState<LineupEntry[]>(() =>
    (saved?.players ?? []).map((name, i) => ({ id: saved?.playerIds?.[i] ?? null, name })),
  );
  /** A short note under the name field (duplicate names and similar). */
  const [hint, setHint] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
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
  const warningColor = useThemeColor({}, 'warning');

  // Saved players show their current name, so a rename is reflected here.
  // A remembered player who has since been deleted counts as new again.
  const players = useMemo(() => {
    const byId = new Map(playerProfiles.map((p) => [p.id, p]));
    return lineup.map((e): LineupEntry => {
      const saved = e.id ? byId.get(e.id) : undefined;
      return saved ? { id: saved.id, name: saved.name } : { id: null, name: e.name };
    });
  }, [lineup, playerProfiles]);

  const isInLineup = (entry: LineupEntry) =>
    players.some((p) => (entry.id !== null && p.id === entry.id) || playerKey(p.name) === playerKey(entry.name));

  // Saved players not in the lineup yet, filtered by what's typed.
  const suggestions = useMemo(() => {
    const query = playerKey(playerName);
    const inLineup = new Set(players.map((p) => p.id ?? `name:${playerKey(p.name)}`));
    return sortPlayersForPicking(playerProfiles)
      .filter((p) => !inLineup.has(p.id) && !inLineup.has(`name:${playerKey(p.name)}`))
      .filter((p) => query === '' || playerKey(p.name).includes(query))
      .slice(0, MAX_SUGGESTIONS);
  }, [playerProfiles, players, playerName]);

  const addToLineup = (entry: LineupEntry) => {
    if (isInLineup(entry)) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setHint(`${entry.name} is already in the lineup.`);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLineup((prev) => [...prev, entry]);
    setPlayerName('');
    setHint(null);
  };

  const handleNameChange = (text: string) => {
    setPlayerName(text);
    setHint(null);
  };

  const handleAddPlayer = async () => {
    const name = cleanName(playerName);
    if (name === '') {
      inputRef.current?.focus();
      return;
    }

    const saved = findPlayerByName(playerProfiles, name);
    if (!saved || isInLineup({ id: saved.id, name: saved.name })) {
      addToLineup({ id: saved?.id ?? null, name });
      inputRef.current?.focus();
      return;
    }

    // A saved player has this name: the same person, or someone else called the same?
    const samePerson = await confirmAction({
      title: `${saved.name} is already a saved player`,
      message: 'Is this the same person? Their games and balance are kept together.',
      confirmText: 'Same player',
      cancelText: 'Someone new',
    });
    if (samePerson) {
      addToLineup({ id: saved.id, name: saved.name });
    } else {
      setHint(`Give the new player a different name, like "${saved.name} 2" or a nickname, so you can tell them apart.`);
    }
    inputRef.current?.focus();
  };

  const handleRemovePlayer = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLineup((prev) => prev.filter((_, i) => i !== index));
  };

  const movePlayer = (from: number, to: number) => {
    if (to < 0 || to >= lineup.length) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLineup((prev) => {
      const next = [...prev];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  };
  const handleMoveUp = (index: number) => movePlayer(index, index - 1);
  const handleMoveDown = (index: number) => movePlayer(index, index + 1);

  const handleStartGame = async () => {
    if (players.length < 2 || starting) return;
    setStarting(true);
    try {
      // Saves new names to the player list and returns everyone's permanent id.
      const matchPlayers = await registerLineup(players);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLastSetup({
        startBall,
        endBall,
        players: matchPlayers.map((p) => p.name),
        playerIds: matchPlayers.map((p) => p.id),
      });
      onStartGame(startBall, endBall, matchPlayers);
    } finally {
      setStarting(false);
    }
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
    setLineup([]);
    setHint(null);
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
              placeholder="Player name"
              placeholderTextColor={mutedColor}
              value={playerName}
              onChangeText={handleNameChange}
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

          {hint && <Text style={[styles.hint, { color: warningColor }]}>{hint}</Text>}

          {suggestions.length > 0 && (
            <View style={styles.suggestions}>
              <Text style={[styles.label, { color: mutedColor }]}>SAVED PLAYERS · TAP TO ADD</Text>
              <View style={styles.chipRow}>
                {suggestions.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => addToLineup({ id: p.id, name: p.name })}
                    style={[styles.chip, { borderColor, backgroundColor: cardBackground }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${p.name}`}
                  >
                    <MaterialIcons name="add" size={14} color={primaryColor} />
                    <Text style={[styles.chipText, { color: textColor }]}>{p.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {players.length > 0 && (
            <View style={styles.playerList}>
              {players.map((player, index) => (
                <View
                  key={player.id ?? `new:${playerKey(player.name)}`}
                  style={[styles.playerCard, { backgroundColor: cardBackground, borderColor }]}
                >
                  <View style={styles.positionBadge}>
                    <Text style={[styles.positionText, { color: primaryColor }]}>#{index + 1}</Text>
                  </View>
                  <Text style={[styles.playerName, { color: textColor }]}>{player.name}</Text>
                  {player.id === null && (
                    <Text style={[styles.newBadge, { color: primaryColor }]}>NEW</Text>
                  )}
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
          disabled={players.length < 2 || starting}
          style={[
            styles.startButton,
            {
              backgroundColor: primaryColor,
              opacity: players.length < 2 || starting ? 0.5 : 1,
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
  hint: {
    fontSize: 11,
    marginTop: 8,
    lineHeight: 16,
  },
  suggestions: {
    marginTop: 12,
    gap: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  newBadge: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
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
