import React, { useMemo } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeModal, useSafeOverlayPadding } from '@/components/SafeModal';
import { useThemeColor } from '@/hooks/useThemeColor';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { Player, TurnLogEntry } from '@/contexts/GameContext';

interface EndGameOverlayProps {
  visible: boolean;
  players: Player[];
  winnerId: string | null;
  /**
   * false: the game just reached its end and the result still needs confirming
   * (Confirm / Undo / Review). true: the result is confirmed and saved to History.
   */
  isConfirmed: boolean;
  /** The entry that ended the game, shown so the user can check it. */
  lastLog?: TurnLogEntry | null;
  onConfirm: () => void;
  onUndoLast: () => void;
  onNextMatch: () => void;
  onNewMatch: () => void;
  onViewLogs: () => void;
}

function describeEntry(log: TurnLogEntry): string {
  const outcome =
    log.outcome === 'NO_POINT' ? 'No point' : log.outcome === 'POINT' ? 'Point' : log.outcome === 'RACE' ? 'Race' : 'Next';
  return log.outcome === 'NEXT'
    ? `${log.playerName}: ${outcome}`
    : `${log.playerName}: ${outcome} on ball ${log.resolvedBall}`;
}

export function EndGameOverlay({
  visible,
  players,
  winnerId,
  isConfirmed,
  lastLog,
  onConfirm,
  onUndoLast,
  onNextMatch,
  onNewMatch,
  onViewLogs,
}: EndGameOverlayProps) {
  const cardBackground = useThemeColor({}, 'cardBackground');
  const textColor = useThemeColor({}, 'text');
  const primaryColor = useThemeColor({}, 'primary');
  const mutedColor = useThemeColor({}, 'neutral500');
  const warningColor = useThemeColor({}, 'warning');
  const overlayPad = useSafeOverlayPadding(24);

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.racesCommitted !== b.racesCommitted) return a.racesCommitted - b.racesCommitted;
      return a.originalIndex - b.originalIndex;
    });
  }, [players]);

  const winner = sortedPlayers.find((p) => p.id === winnerId) ?? sortedPlayers[0];

  return (
    <SafeModal visible={visible} animationType="fade" transparent>
      <View style={[styles.overlay, overlayPad, { backgroundColor: 'rgba(0,0,0,0.8)' }]}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.content, { backgroundColor: cardBackground }]}>
            <View style={styles.trophy}>
              <MaterialIcons
                name={isConfirmed ? 'emoji-events' : 'fact-check'}
                size={isConfirmed ? 64 : 56}
                color={isConfirmed ? primaryColor : warningColor}
              />
            </View>

            <Text style={[styles.title, { color: textColor }]}>
              {isConfirmed ? 'Game Complete!' : 'Confirm Result'}
            </Text>
            <Text style={[styles.winnerText, { color: isConfirmed ? primaryColor : textColor }]}>
              {isConfirmed ? `${winner?.name} Wins!` : `${winner?.name} wins?`}
            </Text>

            {!isConfirmed && (
              <View style={[styles.checkBox, { borderColor: warningColor + '55', backgroundColor: warningColor + '14' }]}>
                <Text style={[styles.checkText, { color: textColor }]}>
                  Check the final entry before the game is saved to History.
                </Text>
                {lastLog && (
                  <Text style={[styles.lastEntry, { color: textColor }]}>Last entry: {describeEntry(lastLog)}</Text>
                )}
              </View>
            )}

            <View style={styles.standings}>
              <Text style={[styles.standingsTitle, { color: mutedColor }]}>
                {isConfirmed ? 'Final Standings' : 'Standings'}
              </Text>
              {sortedPlayers.map((player, index) => (
                <View key={player.id} style={[styles.standingRow, { borderBottomColor: mutedColor }]}>
                  <Text style={[styles.rank, { color: mutedColor }]}>#{index + 1}</Text>
                  <Text style={[styles.playerName, { color: textColor }]}>{player.name}</Text>
                  <Text style={[styles.score, { color: textColor }]}>{player.score}</Text>
                </View>
              ))}
            </View>

            {isConfirmed ? (
              <View style={styles.actions}>
                <TouchableOpacity
                  onPress={onNextMatch}
                  accessibilityRole="button"
                  style={[styles.button, styles.primaryButton, { backgroundColor: primaryColor }]}
                >
                  <Text style={styles.primaryButtonText}>Next Match</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onNewMatch}
                  accessibilityRole="button"
                  style={[styles.button, styles.secondaryButton, { borderColor: primaryColor }]}
                >
                  <Text style={[styles.secondaryButtonText, { color: primaryColor }]}>New Match</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onViewLogs}
                  accessibilityRole="button"
                  style={[styles.button, styles.secondaryButton, { borderColor: primaryColor }]}
                >
                  <Text style={[styles.secondaryButtonText, { color: primaryColor }]}>View Logs</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.actions}>
                <TouchableOpacity
                  onPress={onConfirm}
                  accessibilityRole="button"
                  style={[styles.button, styles.primaryButton, { backgroundColor: primaryColor }]}
                >
                  <Text style={styles.primaryButtonText}>Confirm Winner</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onUndoLast}
                  accessibilityRole="button"
                  style={[styles.button, styles.secondaryButton, { borderColor: warningColor }]}
                >
                  <Text style={[styles.secondaryButtonText, { color: warningColor }]}>Undo Last Entry</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onViewLogs}
                  accessibilityRole="button"
                  style={[styles.button, styles.secondaryButton, { borderColor: primaryColor }]}
                >
                  <Text style={[styles.secondaryButtonText, { color: primaryColor }]}>Review & Edit Logs</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </SafeModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  scroll: { width: '100%', maxWidth: 400 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 12 },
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
    marginBottom: 20,
    textAlign: 'center',
  },
  checkBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    marginBottom: 20,
  },
  checkText: { fontSize: 14, fontWeight: '600', lineHeight: 20, textAlign: 'center' },
  lastEntry: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  standings: {
    width: '100%',
    marginBottom: 24,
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
