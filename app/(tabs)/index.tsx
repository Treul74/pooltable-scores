import { HamburgerButton } from '@/components/navigation/AppSideMenu';
import { ResumeUnfinishedMatchModal } from '@/components/persistence/ResumeUnfinishedMatchModal';
import { BallStrip } from '@/components/pool/BallStrip';
import { EndGameOverlay } from '@/components/pool/EndGameOverlay';
import { GameSetup } from '@/components/pool/GameSetup';
import { PlayerCard } from '@/components/pool/PlayerCard';
import { ScoringPanel } from '@/components/pool/ScoringPanel';
import { SafeModal, useSafeOverlayPadding } from '@/components/SafeModal';
import { useAppData } from '@/contexts/AppDataContext';
import type { MatchPlayer } from '@/engine/players';
import { useGame } from '@/contexts/GameContext';
import { useGameSettings } from '@/contexts/GameSettingsContext';
import { useTabBarOverlap } from '@/hooks/useTabBarOverlap';
import { useThemeColor } from '@/hooks/useThemeColor';
import { router, useIsFocused } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type PendingAction = { type: 'RACE' | 'NO_POINT'; ball: number } | null;
type PendingStart = { startBall: number; endBall: number; players: MatchPlayer[] } | null;

export default function LiveScreen() {
  const {
    match,
    setup,
    startMatch,
    hydrateMatch,
    point,
    race,
    manualRace,
    noPoint,
    undo,
    resetMatch,
    nextMatch,
    forcePlayer,
    isConcluded,
    concludeMatch,
  } = useGame();
  const isFocused = useIsFocused();

  const { settings } = useGameSettings();
  const { activeMatch, clearActiveMatch } = useAppData();

  const backgroundColor = useThemeColor({}, 'background');
  const insets = useSafeAreaInsets();
  // Keeps dialog content clear of the status bar and navigation bar.
  const overlayPad = useSafeOverlayPadding(24);
  const tabBarOverlap = useTabBarOverlap();
  const scrollBottomPadding = tabBarOverlap + 16;

  /** Ball the user tapped, remembered only until the next log entry. */
  const [ballChoice, setBallChoice] = useState<{ ball: number; logCount: number } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  /** Holds the params typed in GameSetup while the conflict modal is shown. */
  const [pendingStart, setPendingStart] = useState<PendingStart>(null);

  const [manualRacePlayerIndex, setManualRacePlayerIndex] = useState<number | null>(null);
  const [manualRaceBall, setManualRaceBall] = useState<number | null>(null);
  const [showManualRaceConfirm, setShowManualRaceConfirm] = useState(false);

  const cardBg = useThemeColor({}, 'cardBackground');
  const textColor = useThemeColor({}, 'text');
  const borderColor = useThemeColor({}, 'cardBorder');
  const mutedColor = useThemeColor({}, 'neutral500');
  const dangerColor = useThemeColor({}, 'danger');
  const warningColor = useThemeColor({}, 'warning');

  // ── Ball selection ───────────────────────────────────────────────────────
  // Defaults to the target ball. A tapped ball applies until the next entry is
  // logged (or it leaves the table), then it goes back to the target ball.
  const selectedBall = useMemo<number | null>(() => {
    if (!match || match.activeBall === null) return null;
    if (
      ballChoice &&
      ballChoice.logCount === match.logs.length &&
      match.remainingBalls.includes(ballChoice.ball)
    ) {
      return ballChoice.ball;
    }
    return match.activeBall;
  }, [match, ballChoice]);

  const setSelectedBall = useCallback(
    (ball: number) => setBallChoice(match ? { ball, logCount: match.logs.length } : null),
    [match],
  );

  // ── Per-player chip data ─────────────────────────────────────────────────

  const perPlayerChips = useMemo(() => {
    if (!match) return new Map<string, { points: number[]; races: number[]; noPoints: number[] }>();
    const map = new Map<string, { points: number[]; races: number[]; noPoints: number[] }>();
    for (const p of match.players) map.set(p.id, { points: [], races: [], noPoints: [] });
    for (const log of match.logs) {
      const entry = map.get(log.playerId);
      if (!entry) continue;
      if (log.outcome === 'POINT') entry.points.push(log.resolvedBall);
      if (log.outcome === 'RACE') entry.races.push(log.resolvedBall);
      if (log.outcome === 'NO_POINT') entry.noPoints.push(log.resolvedBall);
    }
    return map;
  }, [match]);

  // ── Start-game conflict handling ─────────────────────────────────────────

  /**
   * Called by GameSetup when the user presses START GAME.
   * If there is already a saved active match, we pause and show the conflict
   * modal instead of immediately starting (which would silently overwrite it).
   * The setup form data is preserved in `pendingStart` so nothing is lost.
   */
  const handleStartGame = (startBall: number, endBall: number, players: MatchPlayer[]) => {
    // A saved match is either in progress or finished but not yet confirmed.
    const hasStaleActiveMatch = activeMatch !== null;
    if (hasStaleActiveMatch) {
      // Stash params and show conflict modal — do NOT clear the form.
      setPendingStart({ startBall, endBall, players });
      return;
    }
    startMatch(startBall, endBall, players);
  };

  const handleConflictResume = () => {
    if (!activeMatch) return;
    setPendingStart(null);
    hydrateMatch(activeMatch);
    router.push('/');
  };

  const handleConflictDiscard = () => {
    if (!pendingStart) return;
    clearActiveMatch();
    startMatch(pendingStart.startBall, pendingStart.endBall, pendingStart.players);
    setPendingStart(null);
  };

  const handleConflictCancel = () => {
    // Return to setup — preserve all typed data (GameSetup owns its own state).
    setPendingStart(null);
  };

  // ── Scoring action handlers ───────────────────────────────────────────────

  const handleRace = () => {
    if (selectedBall === null) return;
    if (settings.confirmPenalties) {
      setPendingAction({ type: 'RACE', ball: selectedBall });
    } else {
      race(selectedBall);
    }
  };

  const handleNoPoint = () => {
    if (selectedBall === null) return;
    if (settings.confirmPenalties) {
      setPendingAction({ type: 'NO_POINT', ball: selectedBall });
    } else {
      noPoint(selectedBall);
    }
  };

  const handlePlayerCardPress = (index: number) => {
    if (!match || match.isGameOver) return;
    if (match.players[index]?.isEliminated) return;
    forcePlayer(index);
  };

  const handlePlayerCardLongPress = (index: number) => {
    if (!match || match.isGameOver) return;
    if (!settings.enableLongPressRace) return;
    if (match.players[index]?.isEliminated) return;

    setManualRacePlayerIndex(index);
  };

  const handleManualBallSelect = (ball: number) => {
    setManualRaceBall(ball);
    if (settings.confirmPenalties) {
      setShowManualRaceConfirm(true);
    } else {
      if (manualRacePlayerIndex !== null) {
        manualRace(manualRacePlayerIndex, ball);
        setManualRacePlayerIndex(null);
        setManualRaceBall(null);
      }
    }
  };

  const confirmManualRace = () => {
    if (manualRacePlayerIndex !== null && manualRaceBall !== null) {
      manualRace(manualRacePlayerIndex, manualRaceBall);
    }
    setManualRacePlayerIndex(null);
    setManualRaceBall(null);
    setShowManualRaceConfirm(false);
  };

  const closeManualRace = () => {
    setManualRacePlayerIndex(null);
    setManualRaceBall(null);
    setShowManualRaceConfirm(false);
  };

  const handleNewMatch = () => {
    resetMatch({ keepSetup: false });
  };

  const handleViewLogs = () => {
    router.push('/logs');
  };

  // ── Render ───────────────────────────────────────────────────────────────

  if (!match) {
    return (
      <View style={styles.container}>
        <GameSetup onStartGame={handleStartGame} />

        {/* Conflict modal: shown when Start Game is pressed with a stale active match */}
        {pendingStart !== null && activeMatch !== null && (
          <ResumeUnfinishedMatchModal
            visible
            match={activeMatch}
            onResume={handleConflictResume}
            onDiscard={handleConflictDiscard}
            onCancel={handleConflictCancel}
          />
        )}

        {/* Floating hamburger over setup screen */}
        <HamburgerButton style={StyleSheet.flatten([styles.floatingHamburger, { top: insets.top + 8 }])} />
      </View>
    );
  }

  const scoringDisabled = selectedBall === null || match.isGameOver;

  return (
    <View style={[styles.container, { backgroundColor }]}>
      <BallStrip
        remainingBalls={match.remainingBalls}
        activeBall={match.activeBall}
        selectedBall={selectedBall}
        onSelectBall={setSelectedBall}
      />

      <ScrollView
        style={styles.playersContainer}
        contentContainerStyle={[styles.playersContent, { paddingBottom: scrollBottomPadding }]}
      >
        {match.players.map((player, index) => (
          <PlayerCard
            key={player.id}
            name={player.name}
            score={player.score}
            position={player.originalIndex}
            pointChips={perPlayerChips.get(player.id)?.points ?? []}
            raceChips={perPlayerChips.get(player.id)?.races ?? []}
            noPointChips={perPlayerChips.get(player.id)?.noPoints ?? []}
            isActive={index === match.currentPlayerIndex}
            isEliminated={player.isEliminated}
            onPress={
              !player.isEliminated
                ? () => handlePlayerCardPress(index)
                : undefined
            }
            onLongPress={
              settings.enableLongPressRace && !player.isEliminated
                ? () => handlePlayerCardLongPress(index)
                : undefined
            }
          />
        ))}
      </ScrollView>

      <ScoringPanel
        onPoint={() => {
          if (selectedBall === null) return;
          point(selectedBall);
        }}
        onRace={handleRace}
        onNoPoint={handleNoPoint}
        onUndo={() => undo()}
        disabled={scoringDisabled}
        canUndo={match.logs.length > 0}
      />

      <EndGameOverlay
        // Only while this tab is on screen, so it never covers the Logs tab.
        visible={match.isGameOver && isFocused}
        players={match.players}
        winnerId={match.winnerId}
        isConfirmed={isConcluded}
        lastLog={match.logs[match.logs.length - 1] ?? null}
        onConfirm={() => concludeMatch()}
        onUndoLast={() => undo()}
        onNextMatch={() => nextMatch()}
        onNewMatch={handleNewMatch}
        onViewLogs={handleViewLogs}
      />

      {/* RACE / NO_POINT confirmation modal */}
      <SafeModal
        visible={pendingAction !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingAction(null)}
      >
        <View style={[styles.modalOverlay, overlayPad]}>
          <View style={[styles.modalBox, { backgroundColor: cardBg, borderColor }]}>
            <View
              style={[
                styles.modalIconRow,
                {
                  backgroundColor:
                    pendingAction?.type === 'RACE' ? warningColor + '22' : dangerColor + '22',
                },
              ]}
            >
              <Text
                style={[
                  styles.modalIcon,
                  { color: pendingAction?.type === 'RACE' ? warningColor : dangerColor },
                ]}
              >
                {pendingAction?.type === 'RACE' ? '⚑' : '✕'}
              </Text>
            </View>
            <Text style={[styles.modalTitle, { color: textColor }]}>Confirm Action</Text>
            <Text style={[styles.modalMessage, { color: mutedColor }]}>
              {pendingAction?.type === 'RACE'
                ? `Record a RACE for Ball ${pendingAction.ball}?`
                : `Record a NO POINT for Ball ${pendingAction?.ball}?`}
            </Text>
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnCancel, { borderColor }]}
                onPress={() => setPendingAction(null)}
              >
                <Text style={[styles.modalBtnText, { color: mutedColor }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.modalBtn,
                  styles.modalBtnConfirm,
                  {
                    backgroundColor:
                      pendingAction?.type === 'RACE' ? warningColor : dangerColor,
                  },
                ]}
                onPress={() => {
                  if (!pendingAction) return;
                  if (pendingAction.type === 'RACE') race(pendingAction.ball);
                  else noPoint(pendingAction.ball);
                  setPendingAction(null);
                }}
              >
                <Text style={styles.modalBtnTextConfirm}>Confirm</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </SafeModal>

      {/* Manual Race Recording Modal */}
      <SafeModal
        visible={manualRacePlayerIndex !== null && !showManualRaceConfirm}
        transparent
        animationType="slide"
        onRequestClose={closeManualRace}
      >
        <Pressable style={[styles.modalOverlay, overlayPad]} onPress={closeManualRace}>
          <Pressable style={[styles.modalBox, { backgroundColor: cardBg, borderColor, maxWidth: 360 }]} onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: textColor }]}>
              Record Race for {manualRacePlayerIndex !== null ? match.players[manualRacePlayerIndex].name : ''}
            </Text>
            <Text style={[styles.modalMessage, { color: mutedColor, marginBottom: 8 }]}>
              Select a ball number to record a manual race.
            </Text>

            <View style={styles.ballGrid}>
              {Array.from({ length: (setup?.endBall ?? 15) - (setup?.startBall ?? 1) + 1 }, (_, i) => (setup?.startBall ?? 1) + i).map((ball) => (
                <Pressable
                  key={ball}
                  style={[
                    styles.gridBall,
                    { borderColor: borderColor, backgroundColor: cardBg }
                  ]}
                  onPress={() => handleManualBallSelect(ball)}
                >
                  <Text style={[styles.gridBallText, { color: textColor }]}>{ball}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={[styles.modalBtn, styles.modalBtnCancel, { borderColor, marginTop: 12, width: '100%' }]}
              onPress={closeManualRace}
            >
              <Text style={[styles.modalBtnText, { color: mutedColor }]}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </SafeModal>

      {/* Manual Race Confirmation Modal */}
      <SafeModal
        visible={showManualRaceConfirm}
        transparent
        animationType="fade"
        onRequestClose={closeManualRace}
      >
        <Pressable style={[styles.modalOverlay, overlayPad]} onPress={closeManualRace}>
          <Pressable style={[styles.modalBox, { backgroundColor: cardBg, borderColor }]} onPress={() => {}}>
            <View style={[styles.modalIconRow, { backgroundColor: warningColor + '22' }]}>
              <Text style={[styles.modalIcon, { color: warningColor }]}>⚑</Text>
            </View>
            <Text style={[styles.modalTitle, { color: textColor }]}>Confirm Manual Race</Text>
            <Text style={[styles.modalMessage, { color: mutedColor }]}>
              Record race with ball {manualRaceBall} for {manualRacePlayerIndex !== null ? match.players[manualRacePlayerIndex].name : ''}?
            </Text>
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnCancel, { borderColor }]}
                onPress={() => {
                  setShowManualRaceConfirm(false);
                  setManualRaceBall(null);
                }}
              >
                <Text style={[styles.modalBtnText, { color: mutedColor }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalBtnConfirm, { backgroundColor: warningColor }]}
                onPress={confirmManualRace}
              >
                <Text style={styles.modalBtnTextConfirm}>Confirm</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </SafeModal>

      {/* Floating hamburger over the live game */}
      <HamburgerButton style={StyleSheet.flatten([styles.floatingHamburger, { top: insets.top + 8 }])} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  floatingHamburger: {
    position: 'absolute',
    right: 12,
    zIndex: 100,
  },
  playersContainer: {
    flex: 1,
  },
  playersContent: {
    padding: 16,
    paddingTop: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalBox: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  modalIconRow: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalIcon: {
    fontSize: 22,
    fontWeight: '700',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalMessage: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalBtnCancel: {
    borderWidth: 1,
  },
  modalBtnConfirm: {},
  modalBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalBtnTextConfirm: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  ballGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    paddingVertical: 10,
  },
  gridBall: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridBallText: {
    fontSize: 16,
    fontWeight: '800',
  },
});
