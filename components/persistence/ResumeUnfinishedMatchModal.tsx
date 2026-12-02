import React from 'react';
import { SafeModal, useSafeOverlayPadding } from '@/components/SafeModal';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useThemeColor } from '@/hooks/useThemeColor';
import type { ActiveMatchDTO } from '@/storage/types';

interface Props {
  visible: boolean;
  match: ActiveMatchDTO;
  onResume: () => void;
  onDiscard: () => void;
  /**
   * When provided the modal enters "conflict mode" — triggered when the user
   * presses Start Game while an unfinished match already exists.
   * A Cancel button is added so the user can return to their setup without
   * losing any typed data.
   */
  onCancel?: () => void;
}

export function ResumeUnfinishedMatchModal({ visible, match, onResume, onDiscard, onCancel }: Props) {
  const cardBg = useThemeColor({}, 'cardBackground');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const warning = useThemeColor({}, 'warning');
  const neutral100 = useThemeColor({}, 'neutral100');
  const overlayPad = useSafeOverlayPadding(28);

  const isConflictMode = !!onCancel;

  const playerNames = match.players.map((p) => p.name).join(', ');
  const ballRange = `Balls ${match.ballRange.start}–${match.ballRange.end}`;
  const actionCount = match.logs.length;
  const savedDate = new Date(match.timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <SafeModal visible={visible} transparent animationType="fade">
      <View style={[styles.overlay, overlayPad]}>
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
          {/* Icon */}
          <View
            style={[
              styles.iconRing,
              {
                backgroundColor: isConflictMode ? warning + '18' : primary + '18',
                borderColor: isConflictMode ? warning + '40' : primary + '40',
              },
            ]}
          >
            <MaterialIcons
              name={isConflictMode ? 'warning' : 'restore'}
              size={32}
              color={isConflictMode ? warning : primary}
            />
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: text }]}>
            {isConflictMode ? 'Unfinished Match Exists' : 'Resume Unfinished Match?'}
          </Text>
          <Text style={[styles.subtitle, { color: muted }]}>
            {isConflictMode
              ? 'A previous match is still in progress. Choose how to proceed.'
              : 'A match was interrupted. Pick up where you left off.'}
          </Text>

          {/* Match Info */}
          <View style={[styles.infoBox, { backgroundColor: neutral100, borderColor: border }]}>
            <View style={styles.infoRow}>
              <MaterialIcons name="sports" size={14} color={muted} />
              <Text style={[styles.infoText, { color: muted }]}>{ballRange}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialIcons name="group" size={14} color={muted} />
              <Text style={[styles.infoText, { color: muted }]} numberOfLines={1}>
                {playerNames}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialIcons name="list" size={14} color={muted} />
              <Text style={[styles.infoText, { color: muted }]}>
                {actionCount} {actionCount === 1 ? 'action' : 'actions'} logged
              </Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialIcons name="access-time" size={14} color={muted} />
              <Text style={[styles.infoText, { color: muted }]}>{savedDate}</Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.buttons}>
            <Pressable
              style={[styles.btn, styles.btnPrimary, { backgroundColor: primary }]}
              onPress={onResume}
            >
              <MaterialIcons name="play-arrow" size={18} color="#fff" />
              <Text style={styles.btnPrimaryText}>Resume Match</Text>
            </Pressable>

            <Pressable
              style={[styles.btn, styles.btnSecondary, { borderColor: danger }]}
              onPress={onDiscard}
            >
              <MaterialIcons name="delete-outline" size={16} color={danger} />
              <Text style={[styles.btnSecondaryText, { color: danger }]}>
                {isConflictMode ? 'Discard & Start New' : 'Discard'}
              </Text>
            </Pressable>

            {isConflictMode && (
              <Pressable
                style={[styles.btn, styles.btnCancel, { borderColor: border }]}
                onPress={onCancel}
              >
                <MaterialIcons name="arrow-back" size={16} color={muted} />
                <Text style={[styles.btnCancelText, { color: muted }]}>Back to Setup</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </SafeModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 16,
  },
  iconRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: -8,
  },
  infoBox: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 13,
    flex: 1,
    fontWeight: '500',
  },
  buttons: {
    width: '100%',
    gap: 10,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  btnPrimary: {},
  btnSecondary: {
    borderWidth: 1.5,
  },
  btnCancel: {
    borderWidth: 1,
  },
  btnPrimaryText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  btnSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  btnCancelText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
