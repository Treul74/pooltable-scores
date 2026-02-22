import React, { useMemo } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Modal } from 'react-native';
import { useThemeColor } from '@/hooks/useThemeColor';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Player } from '@/contexts/GameContext';

interface EndGameOverlayProps {
  visible: boolean;
  players: Player[];
  winnerId: string | null;
  onNextMatch: () => void;
  onNewMatch: () => void;
  onViewLogs: () => void;
}

export function EndGameOverlay({ visible, players, winnerId, onNextMatch, onNewMatch, onViewLogs }: EndGameOverlayProps) {
  const cardBackground = useThemeColor({}, 'cardBackground');
  const textColor = useThemeColor({}, 'text');
  const primaryColor = useThemeColor({}, 'primary');
  const mutedColor = useThemeColor({}, 'neutral500');

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.racesCommitted !== b.racesCommitted) return a.racesCommitted - b.racesCommitted;
      return a.originalIndex - b.originalIndex;
    });
  }, [players]);

  const winner = sortedPlayers.find((p) => p.id === winnerId) ?? sortedPlayers[0];

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.8)' }]}>
        <View style={[styles.content, { backgroundColor: cardBackground }]}>
          <View style={styles.trophy}>
            <MaterialIcons name="emoji-events" size={64} color={primaryColor} />
          </View>

          <Text style={[styles.title, { color: textColor }]}>Game Complete!</Text>
          <Text style={[styles.winnerText, { color: primaryColor }]}>{winner?.name} Wins!</Text>

          <View style={styles.standings}>
            <Text style={[styles.standingsTitle, { color: mutedColor }]}>Final Standings</Text>
            {sortedPlayers.map((player, index) => (
              <View key={player.name} style={[styles.standingRow, { borderBottomColor: mutedColor }]}>
                <Text style={[styles.rank, { color: mutedColor }]}>#{index + 1}</Text>
                <Text style={[styles.playerName, { color: textColor }]}>{player.name}</Text>
                <Text style={[styles.score, { color: textColor }]}>{player.score}</Text>
              </View>
            ))}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={onNextMatch}
              style={[styles.button, styles.primaryButton, { backgroundColor: primaryColor }]}
            >
              <Text style={styles.primaryButtonText}>Next Match</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onNewMatch}
              style={[styles.button, styles.secondaryButton, { borderColor: primaryColor }]}
            >
              <Text style={[styles.secondaryButtonText, { color: primaryColor }]}>New Match</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onViewLogs}
              style={[styles.button, styles.secondaryButton, { borderColor: primaryColor }]}
            >
              <Text style={[styles.secondaryButtonText, { color: primaryColor }]}>View Logs</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 32,
    padding: 32,
    alignItems: 'center',
  },
  trophy: {
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    marginBottom: 8,
  },
  winnerText: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 32,
  },
  standings: {
    width: '100%',
    marginBottom: 32,
  },
  standingsTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 16,
  },
  standingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 16,
  },
  rank: {
    fontSize: 16,
    fontWeight: '600',
    width: 40,
  },
  playerName: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
  },
  score: {
    fontSize: 24,
    fontWeight: '900',
  },
  actions: {
    width: '100%',
    gap: 12,
  },
  button: {
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButton: {
    width: '100%',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  secondaryButton: {
    borderWidth: 2,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
});
