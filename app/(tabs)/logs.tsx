import { HamburgerButton } from '@/components/navigation/AppSideMenu';
import { SafeScreen } from '@/components/SafeScreen';
import type {
  IntentLogEntry,
  MatchSetup,
  MatchState,
  Outcome,
  TurnLogEntry,
} from '@/contexts/GameContext';
import { SafeModal, useSafeOverlayPadding } from '@/components/SafeModal';
import { useGame } from '@/contexts/GameContext';
import { useHistory } from '@/contexts/HistoryContext';
import { replayLogs, validateIntentLog } from '@/engine/numericalRotation/replayLogs';
import { useTabBarOverlap } from '@/hooks/useTabBarOverlap';
import { useThemeColor } from '@/hooks/useThemeColor';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { router } from 'expo-router';
import { confirmAction, showMessage } from '@/lib/dialogs';

// ─── Types ────────────────────────────────────────────────────────────────────

type IndexedLog = TurnLogEntry & { turnIndex: number };

type ListItem =
  | { type: 'header'; round: number; id: string }
  | { type: 'entry'; log: IndexedLog; id: string };

type C = {
  background: string;
  text: string;
  cardBg: string;
  border: string;
  muted: string;
  success: string;
  warning: string;
  danger: string;
  neutral: string;
  accent: string;
  subtle: string;
};

// ─── Pure helpers ─────────────────────────────────────────────────────────────

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function valueDelta(log: TurnLogEntry): string {
  if (log.outcome === 'POINT') return `+${log.value}`;
  if (log.outcome === 'RACE') return `-${log.value}`;
  return '0';
}

function formatOutcome(outcome: Outcome): string {
  if (outcome === 'NO_POINT') return 'NO POINT';
  return outcome;
}

function outcomeColor(outcome: Outcome, c: C): string {
  if (outcome === 'POINT') return c.success;
  if (outcome === 'RACE') return c.danger;
  if (outcome === 'NO_POINT') return c.neutral;
  return c.muted;
}

function buildListItems(logs: TurnLogEntry[], playerCount: number): ListItem[] {
  if (!logs.length) return [];

  const p = Math.max(playerCount, 1);
  const indexed = logs.map<IndexedLog>((l, i) => ({ ...l, turnIndex: i + 1 }));

  const groups: { round: number; entries: IndexedLog[] }[] = [];
  let round = 1;
  let rots = 0;
  let batch: IndexedLog[] = [];

  for (const l of indexed) {
    batch.push(l);
    if (l.outcome !== 'POINT') {
      rots++;
      if (rots >= p) {
        groups.push({ round, entries: [...batch] });
        round++;
        rots = 0;
        batch = [];
      }
    }
  }
  if (batch.length) groups.push({ round, entries: batch });

  const items: ListItem[] = [];
  for (const g of [...groups].reverse()) {
    items.push({ type: 'header', round: g.round, id: `rnd-${g.round}` });
    for (const l of [...g.entries].reverse()) {
      items.push({ type: 'entry', log: l, id: l.id });
    }
  }
  return items;
}

function simulateEdit(
  setup: MatchSetup,
  intents: IntentLogEntry[],
  id: string,
  patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>>,
): MatchState | null {
  try {
    return replayLogs(
      setup,
      intents.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    );
  } catch {
    return null;
  }
}

// ─── EditedBadge ──────────────────────────────────────────────────────────────

function EditedBadge({ c }: { c: C }) {
  return (
    <View style={[st.editTag, { backgroundColor: c.muted + '20', borderColor: c.muted + '44' }]}>
      <Text style={[st.editTagTxt, { color: c.muted }]}>edited</Text>
    </View>
  );
}

// ─── ManualBadge ──────────────────────────────────────────────────────────────

function ManualBadge({ c }: { c: C }) {
  return (
    <View style={[st.editTag, { backgroundColor: c.danger + '20', borderColor: c.danger + '44' }]}>
      <Text style={[st.editTagTxt, { color: c.danger }]}>manual</Text>
    </View>
  );
}

// ─── RoundHeader ──────────────────────────────────────────────────────────────

function RoundHeader({ round, c }: { round: number; c: C }) {
  return (
    <View style={st.roundRow}>
      <View style={[st.divider, { backgroundColor: c.border }]} />
      <Text style={[st.roundTxt, { color: c.muted }]}>Round {round}</Text>
      <View style={[st.divider, { backgroundColor: c.border }]} />
    </View>
  );
}

// ─── SwipeAction ─────────────────────────────────────────────────────────────

interface SwipeActionProps {
  progress: SharedValue<number>;
  hiddenOffset: number;
  color: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress: () => void;
}

function SwipeAction({ progress, hiddenOffset, color, icon, label, onPress }: SwipeActionProps) {
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [hiddenOffset, 0], 'clamp') }],
  }));
  return (
    <Animated.View style={[st.swipeWrap, animStyle]}>
      <Pressable style={[st.swipeBtn, { backgroundColor: color }]} onPress={onPress}>
        <MaterialIcons name={icon} size={18} color="#fff" />
        <Text style={st.swipeTxt}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

// ─── LogRow ───────────────────────────────────────────────────────────────────

interface LogRowProps {
  log: IndexedLog;
  c: C;
  openRef: React.MutableRefObject<SwipeableMethods | null>;
  onEdit: (l: IndexedLog) => void;
  onDelete: (l: IndexedLog) => void;
}

const LogRow = React.memo(function LogRow({ log, c, openRef, onEdit, onDelete }: LogRowProps) {
  const ref = useRef<SwipeableMethods>(null);
  const color = outcomeColor(log.outcome, c);
  const delta = valueDelta(log);
  const deltaColor =
    log.outcome === 'POINT' ? c.success : log.outcome === 'RACE' ? c.danger : c.neutral;

  const handleOpen = useCallback(() => {
    if (openRef.current && openRef.current !== ref.current) openRef.current.close();
    openRef.current = ref.current;
  }, [openRef]);

  // Long-press → delete confirmation. Close any swiped-open row first.
  const handleLongPress = useCallback(() => {
    try {
      openRef.current?.close();
    } catch {
      // row already unmounted
    }
    openRef.current = null;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });
    }
    onDelete(log);
  }, [openRef, onDelete, log]);

  // Swipe RIGHT → reveals Edit (left action)
  const renderLeft = useCallback(
    (prog: SharedValue<number>) => (
      <SwipeAction
        progress={prog}
        hiddenOffset={-68}
        color={c.warning}
        icon="edit"
        label="Edit"
        onPress={() => {
          ref.current?.close();
          onEdit(log);
        }}
      />
    ),
    [c.warning, log, onEdit],
  );

  // Swipe LEFT → reveals Delete (right action)
  const renderRight = useCallback(
    (prog: SharedValue<number>) => (
      <SwipeAction
        progress={prog}
        hiddenOffset={68}
        color={c.danger}
        icon="delete"
        label="Delete"
        onPress={() => {
          ref.current?.close();
          onDelete(log);
        }}
      />
    ),
    [c.danger, log, onDelete],
  );

  return (
    <Swipeable
      ref={ref}
      friction={2}
      overshootLeft={false}
      overshootRight={false}
      leftThreshold={40}
      rightThreshold={40}
      renderLeftActions={renderLeft}
      renderRightActions={renderRight}
      onSwipeableOpen={handleOpen}
    >
      {/* Long-press opens the delete confirmation (swipe left/right still works too). */}
      <Pressable
        onLongPress={handleLongPress}
        delayLongPress={450}
        accessibilityRole="button"
        accessibilityLabel={`Turn ${log.turnIndex}, ${log.playerName}`}
        accessibilityHint="Long press to delete this entry"
        style={({ pressed }) => [
          st.row,
          { backgroundColor: pressed ? c.subtle : c.cardBg, borderBottomColor: c.border },
        ]}
      >
        <View style={[st.accent, { backgroundColor: color }]} />
        <View style={st.rowBody}>
          {/* Turn number + timestamp */}
          <View style={st.rowTop}>
            <Text style={[st.turnNum, { color: c.muted }]}>Turn {log.turnIndex}</Text>
            <Text style={[st.ts, { color: c.muted }]}>{formatTime(log.timestamp)}</Text>
          </View>

          {/* Player name + outcome + value delta */}
          <View style={st.rowMid}>
            <Text style={[st.name, { color: c.text }]} numberOfLines={1}>
              {log.playerName}
            </Text>
            <View style={st.rowRight}>
              <Text style={[st.outcomeLbl, { color }]}>{formatOutcome(log.outcome)}</Text>
              <Text style={[st.delta, { color: deltaColor }]}>{delta}</Text>
            </View>
          </View>

          {/* Ball badges + edited marker */}
          {log.outcome !== 'NEXT' && (
            <View style={st.rowFoot}>
              <View style={[st.ball, { borderColor: c.border }]}>
                <Text style={[st.ballLbl, { color: c.muted }]}>T</Text>
                <Text style={[st.ballVal, { color: c.text }]}>{log.targetBall}</Text>
              </View>
              <View style={[st.ball, { borderColor: c.border }]}>
                <Text style={[st.ballLbl, { color: c.muted }]}>R</Text>
                <Text style={[st.ballVal, { color: c.text }]}>{log.resolvedBall}</Text>
              </View>
              {log.wasEdited && <EditedBadge c={c} />}
              {log.manualOverride && <ManualBadge c={c} />}
            </View>
          )}
          {log.outcome === 'NEXT' && log.wasEdited && (
            <View style={st.rowFoot}>
              <EditedBadge c={c} />
            </View>
          )}
        </View>
      </Pressable>
    </Swipeable>
  );
});

// ─── DeleteModal ──────────────────────────────────────────────────────────────

function DeleteModal({
  log,
  c,
  onConfirm,
  onCancel,
}: {
  log: IndexedLog | null;
  c: C;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const overlayPad = useSafeOverlayPadding(20);
  if (!log) return null;
  return (
    <SafeModal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[st.overlay, overlayPad]}>
        <View style={[st.delBox, { backgroundColor: c.cardBg }]}>
          <MaterialIcons name="delete-forever" size={32} color={c.danger} />
          <Text style={[st.modalTitle, { color: c.text }]}>Delete Turn {log.turnIndex}?</Text>
          <Text style={[st.modalSub, { color: c.muted }]}>
            This removes the entry and rebuilds full match state from the log tape.
          </Text>
          <View style={st.modalBtns}>
            <Pressable style={[st.mBtn, { borderColor: c.border }]} onPress={onCancel}>
              <Text style={[st.mBtnTxt, { color: c.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[st.mBtn, { backgroundColor: c.danger, borderColor: c.danger }]}
              onPress={onConfirm}
            >
              <Text style={[st.mBtnTxt, { color: '#fff' }]}>Delete</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeModal>
  );
}

// ─── EditModal ────────────────────────────────────────────────────────────────

const OUTCOMES: Outcome[] = ['POINT', 'NO_POINT', 'RACE', 'NEXT'];

function EditModal({
  log,
  c,
  setup,
  intents,
  currentMatch,
  onConfirm,
  onCancel,
}: {
  log: IndexedLog | null;
  c: C;
  setup: MatchSetup;
  intents: IntentLogEntry[];
  currentMatch: MatchState;
  onConfirm: (
    id: string,
    patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>>,
  ) => void;
  onCancel: () => void;
}) {
  const overlayPad = useSafeOverlayPadding(20);
  // Seeded from the entry being edited; the parent remounts this per entry (key).
  const [selOutcome, setSelOutcome] = useState<Outcome>(log?.outcome ?? 'POINT');
  const [selBall, setSelBall] = useState(log?.resolvedBall ?? setup.startBall);

  /** Balls still on the table just before this entry. */
  const avail = useMemo(() => {
    if (!log) return [];
    const idx = intents.findIndex((i) => i.id === log.id);
    try {
      return replayLogs(setup, intents.slice(0, idx)).remainingBalls;
    } catch {
      const all: number[] = [];
      for (let b = setup.startBall; b <= setup.endBall; b++) all.push(b);
      return all;
    }
  }, [log, intents, setup]);

  const simulated = useMemo(() => {
    if (!log) return null;
    const value = selOutcome === 'NEXT' ? 0 : selBall;
    return simulateEdit(setup, intents, log.id, { outcome: selOutcome, resolvedBall: selBall, value });
  }, [log, selOutcome, selBall, setup, intents]);

  if (!log) return null;

  const confirm = () => {
    const value = selOutcome === 'NEXT' ? 0 : selBall;
    onConfirm(log.id, { outcome: selOutcome, resolvedBall: selBall, value });
  };

  return (
    <SafeModal visible transparent animationType="slide" onRequestClose={onCancel}>
      <View style={[st.overlay, overlayPad]}>
        <View style={[st.editBox, { backgroundColor: c.cardBg }]}>
          {/* Header */}
          <View style={[st.editHead, { borderBottomColor: c.border }]}>
            <Text style={[st.modalTitle, { color: c.text }]}>Edit Turn {log.turnIndex}</Text>
            <Pressable onPress={onCancel} hitSlop={12}>
              <MaterialIcons name="close" size={22} color={c.muted} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }}>
            {/* Current snapshot */}
            <View style={[st.sec, { borderBottomColor: c.border }]}>
              <Text style={[st.secTitle, { color: c.muted }]}>CURRENT ENTRY</Text>
              <Text style={[st.secInfo, { color: c.text }]}>
                {log.playerName} · {log.outcome}
                {log.outcome !== 'NEXT' ? ` · Ball ${log.resolvedBall}` : ''}
              </Text>
            </View>

            {/* Outcome selector */}
            <View style={[st.sec, { borderBottomColor: c.border }]}>
              <Text style={[st.secTitle, { color: c.muted }]}>OUTCOME</Text>
              <View style={st.outcomePicker}>
                {OUTCOMES.map((o) => {
                  const oc = outcomeColor(o, c);
                  const active = selOutcome === o;
                  return (
                    <Pressable
                      key={o}
                      style={[
                        st.outcomeBtn,
                        {
                          borderColor: active ? oc : c.border,
                          backgroundColor: active ? oc + '22' : 'transparent',
                        },
                      ]}
                      onPress={() => setSelOutcome(o)}
                    >
                      <Text style={[st.outcomeTxt, { color: active ? oc : c.muted }]}>{o}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Ball selector */}
            {selOutcome !== 'NEXT' && avail.length > 0 && (
              <View style={[st.sec, { borderBottomColor: c.border }]}>
                <Text style={[st.secTitle, { color: c.muted }]}>RESOLVED BALL</Text>
                <View style={st.ballPicker}>
                  {avail.map((b) => {
                    const active = selBall === b;
                    return (
                      <Pressable
                        key={b}
                        style={[
                          st.ballBtn,
                          {
                            borderColor: active ? c.accent : c.border,
                            backgroundColor: active ? c.accent + '22' : 'transparent',
                          },
                        ]}
                        onPress={() => setSelBall(b)}
                      >
                        <Text style={[st.ballBtnTxt, { color: active ? c.accent : c.text }]}>
                          {b}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Impact preview */}
            {simulated && (
              <View style={[st.sec, { borderBottomColor: c.border }]}>
                <Text style={[st.secTitle, { color: c.muted }]}>IMPACT PREVIEW</Text>
                <View style={st.impact}>
                  <View style={st.impactCol}>
                    <Text style={[st.impactHdr, { color: c.muted }]}>Current</Text>
                    {currentMatch.players.map((p) => (
                      <View key={p.id} style={st.impactRow}>
                        <Text style={[st.impactName, { color: c.text }]} numberOfLines={1}>
                          {p.name}
                        </Text>
                        <Text style={[st.impactScore, { color: c.text }]}>{p.score}</Text>
                      </View>
                    ))}
                  </View>

                  <MaterialIcons
                    name="arrow-forward"
                    size={14}
                    color={c.muted}
                    style={st.impactArrow}
                  />

                  <View style={st.impactCol}>
                    <Text style={[st.impactHdr, { color: c.muted }]}>After Edit</Text>
                    {simulated.players.map((p) => {
                      const cur = currentMatch.players.find((cp) => cp.id === p.id);
                      const diff = p.score - (cur?.score ?? 0);
                      return (
                        <View key={p.id} style={st.impactRow}>
                          <Text
                            style={[
                              st.impactName,
                              {
                                color: p.isEliminated ? c.muted : c.text,
                                textDecorationLine: p.isEliminated ? 'line-through' : 'none',
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {p.name}
                          </Text>
                          <Text
                            style={[
                              st.impactScore,
                              {
                                color: diff > 0 ? c.success : diff < 0 ? c.danger : c.text,
                              },
                            ]}
                          >
                            {p.score}
                            {diff !== 0
                              ? diff > 0
                                ? ` ↑${diff}`
                                : ` ↓${Math.abs(diff)}`
                              : ''}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer actions */}
          <View style={[st.editFoot, { borderTopColor: c.border }]}>
            <Pressable style={[st.mBtn, { borderColor: c.border, flex: 1 }]} onPress={onCancel}>
              <Text style={[st.mBtnTxt, { color: c.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[st.mBtn, { backgroundColor: c.accent, borderColor: c.accent, flex: 1 }]}
              onPress={confirm}
            >
              <Text style={[st.mBtnTxt, { color: '#fff' }]}>Confirm Edit</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeModal>
  );
}

// ─── LogsScreen ───────────────────────────────────────────────────────────────

export default function LogsScreen() {
  const { match, setup, intents, deleteLog, editLog, matchId, isConcluded, reopenMatch } = useGame();
  const { deleteMatch } = useHistory();
  const isFinished = !!match?.isGameOver;
  const tabBarOverlap = useTabBarOverlap();
  const pad = tabBarOverlap + 16;

  const bg = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const cardBg = useThemeColor({}, 'cardBackground');
  const border = useThemeColor({}, 'cardBorder');
  const muted = useThemeColor({}, 'neutral500');
  const success = useThemeColor({}, 'success');
  const warning = useThemeColor({}, 'warning');
  const danger = useThemeColor({}, 'danger');
  const neutral = useThemeColor({}, 'neutral400');
  const accent = useThemeColor({}, 'accent');
  const subtle = useThemeColor({}, 'neutral100');

  const c = useMemo<C>(
    () => ({ background: bg, text, cardBg, border, muted, success, warning, danger, neutral, accent, subtle }),
    [bg, text, cardBg, border, muted, success, warning, danger, neutral, accent, subtle],
  );

  const listRef = useRef<FlatList>(null);
  const openSwipeRef = useRef<SwipeableMethods | null>(null);
  const prevCount = useRef(0);

  const [deleteTarget, setDeleteTarget] = useState<IndexedLog | null>(null);
  const [editTarget, setEditTarget] = useState<IndexedLog | null>(null);

  const playerCount = setup?.players.length ?? 0;

  const visibleLogs = useMemo(
    () => (match?.logs ?? []).filter((l) => l.outcome !== 'NEXT'),
    [match?.logs],
  );

  const items = useMemo(
    () => buildListItems(visibleLogs, playerCount),
    [visibleLogs, playerCount],
  );

  // Clear stale swipeable ref and reset scroll counter when a new match starts.
  // setup changes on START_MATCH, NEXT_MATCH, and RESET_MATCH — any of which
  // unmounts the current LogRow components, making openSwipeRef.current stale.
  useEffect(() => {
    openSwipeRef.current = null;
    prevCount.current = 0;
  }, [setup]);

  // Auto-scroll to top when a new visible entry is added
  useEffect(() => {
    if (visibleLogs.length > prevCount.current && visibleLogs.length > 0) {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
    prevCount.current = visibleLogs.length;
  }, [visibleLogs.length]);

  // A confirmed game is locked: it must be reopened before entries can change.
  const showLockedNotice = useCallback(() => {
    try {
      openSwipeRef.current?.close();
    } catch {
      // row already unmounted
    }
    const msg = 'This result is confirmed and saved to History. Tap "Reopen game" at the top to correct it.';
    showMessage('Game confirmed', msg);
  }, []);
  const handleEdit = useCallback(
    (l: IndexedLog) => (isConcluded ? showLockedNotice() : setEditTarget(l)),
    [isConcluded, showLockedNotice],
  );
  const handleDelete = useCallback(
    (l: IndexedLog) => (isConcluded ? showLockedNotice() : setDeleteTarget(l)),
    [isConcluded, showLockedNotice],
  );

  // A confirmed game is read-only: close any swiped-open row when it gets locked.
  useEffect(() => {
    if (isConcluded) {
      try {
        openSwipeRef.current?.close();
      } catch {
        // row already unmounted
      }
      openSwipeRef.current = null;
    }
  }, [isConcluded]);

  const goToGame = useCallback(() => router.navigate('/'), []);

  /** Undo the confirmation: take the game out of History and return to it for corrections. */
  const performReopen = useCallback(() => {
    if (matchId) {
      deleteMatch(matchId); // removes it from History + player stats, locally and on Supabase
    }
    reopenMatch();
    router.navigate('/');
  }, [matchId, deleteMatch, reopenMatch]);

  const handleReopen = useCallback(() => {
    const title = 'Reopen this game?';
    const msg =
      'The game is removed from History until you confirm the result again. ' +
      'You can then undo or edit entries and keep playing if needed.';
    void confirmAction({ title, message: msg, confirmText: 'Reopen game' }).then((ok) => {
      if (ok) performReopen();
    });
  }, [performReopen]);

  /** Forget the swiped-open row: it may be about to unmount. */
  const resetOpenSwipe = useCallback(() => {
    try {
      openSwipeRef.current?.close();
    } catch {
      // row already unmounted
    }
    openSwipeRef.current = null;
  }, []);

  const confirmDelete = useCallback(() => {
    const target = deleteTarget;
    // Close the dialog first; the list must not change while the modal is closing.
    setDeleteTarget(null);
    if (!target || !setup) return;
    resetOpenSwipe();

    // Explain instead of silently ignoring a delete the match rules reject.
    const remaining = intents.filter((i) => i.id !== target.id);
    if (!validateIntentLog(setup, remaining)) {
      const msg = 'This entry cannot be deleted because later entries depend on it. Edit it instead.';
      showMessage('Cannot delete entry', msg);
      return;
    }

    // Apply after the dialog has started closing. No LayoutAnimation here: on
    // Android's New Architecture it can freeze the UI when combined with a
    // closing modal and a list removing a row.
    requestAnimationFrame(() => deleteLog(target.id));
  }, [deleteTarget, setup, intents, resetOpenSwipe, deleteLog]);

  const confirmEdit = useCallback(
    (id: string, patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>>) => {
      setEditTarget(null);
      resetOpenSwipe();
      requestAnimationFrame(() => editLog(id, patch));
    },
    [editLog, resetOpenSwipe],
  );

  const renderItem = useCallback(
    ({ item }: { item: ListItem }) =>
      item.type === 'header' ? (
        <RoundHeader round={item.round} c={c} />
      ) : (
        <LogRow
          log={item.log}
          c={c}
          openRef={openSwipeRef}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      ),
    [c, handleEdit, handleDelete],
  );

  const keyExtractor = useCallback((item: ListItem) => item.id, []);

  if (!match) {
    return (
      <SafeScreen edges={['top']}>
        <View style={st.header}>
          <View style={st.titleRow}>
            <Text style={[st.title, { color: c.text }]}>Match Logs</Text>
            <HamburgerButton />
          </View>
        </View>
        <View style={st.empty}>
          <MaterialIcons name="description" size={52} color={c.muted} />
          <Text style={[st.emptyTitle, { color: c.muted }]}>No active match</Text>
          <Text style={[st.emptySub, { color: c.muted }]}>
            Select a match from History to review its tape
          </Text>
        </View>
      </SafeScreen>
    );
  }

  return (
    <SafeScreen edges={['top']}>
      <View style={st.header}>
        <View style={st.titleRow}>
          <View>
            <Text style={[st.title, { color: c.text }]}>Match Logs</Text>
            <Text style={[st.subtitle, { color: c.muted }]}>
              {visibleLogs.length} {visibleLogs.length === 1 ? 'action' : 'actions'}
              {visibleLogs.length > 0 && !isConcluded ? '  ·  Long-press an entry to delete' : ''}
            </Text>
          </View>
          <HamburgerButton />
        </View>

        {isFinished && (
          <View
            style={[
              st.statusBanner,
              {
                backgroundColor: (isConcluded ? c.success : c.warning) + '18',
                borderColor: (isConcluded ? c.success : c.warning) + '55',
              },
            ]}
          >
            <MaterialIcons
              name={isConcluded ? 'verified' : 'fact-check'}
              size={20}
              color={isConcluded ? c.success : c.warning}
            />
            <Text style={[st.statusText, { color: c.text }]}>
              {isConcluded
                ? 'Result confirmed and saved to History. Reopen the game to correct an entry.'
                : 'Game finished but not confirmed yet. Swipe an entry to edit or delete it (or long-press to delete), then go back to confirm the winner.'}
            </Text>
            <Pressable
              onPress={isConcluded ? handleReopen : goToGame}
              style={[st.statusBtn, { backgroundColor: isConcluded ? c.warning : c.success }]}
              accessibilityRole="button"
            >
              <MaterialIcons name={isConcluded ? 'lock-open' : 'sports-esports'} size={16} color="#fff" />
              <Text style={st.statusBtnText}>{isConcluded ? 'Reopen game' : 'Back to game'}</Text>
            </Pressable>
          </View>
        )}
      </View>

      {visibleLogs.length === 0 ? (
        <View style={st.empty}>
          <MaterialIcons name="hourglass-empty" size={52} color={c.muted} />
          <Text style={[st.emptyTitle, { color: c.muted }]}>Waiting for first break…</Text>
          <Text style={[st.emptySub, { color: c.muted }]}>
            Actions will appear here as the game progresses
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={items}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={{ paddingBottom: pad }}
          initialNumToRender={20}
          maxToRenderPerBatch={20}
          windowSize={10}
        />
      )}

      <DeleteModal
        log={deleteTarget}
        c={c}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {editTarget && setup && match && (
        <EditModal
          key={editTarget.id}
          log={editTarget}
          c={c}
          setup={setup}
          intents={intents}
          currentMatch={match}
          onConfirm={confirmEdit}
          onCancel={() => setEditTarget(null)}
        />
      )}
    </SafeScreen>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBanner: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  statusText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  statusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    paddingVertical: 10,
  },
  statusBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  title: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },

  // Round header
  roundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 7,
    gap: 8,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  roundTxt: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  // Log row
  row: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 42,
  },
  accent: {
    width: 3,
  },
  rowBody: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 3,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  turnNum: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'SpaceMono',
    letterSpacing: 0.3,
  },
  ts: {
    fontSize: 10,
    fontFamily: 'SpaceMono',
  },
  rowMid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginRight: 6,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  outcomeLbl: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  delta: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'SpaceMono',
    minWidth: 28,
    textAlign: 'right',
  },
  rowFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  ball: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    gap: 3,
  },
  ballLbl: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  ballVal: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'SpaceMono',
  },
  editTag: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  editTagTxt: {
    fontSize: 9,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },

  // Swipe actions
  swipeWrap: {
    justifyContent: 'center',
    height: '100%',
  },
  swipeBtn: {
    width: 68,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  swipeTxt: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },

  // Modal shared
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  modalSub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    opacity: 0.85,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  mBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  mBtnTxt: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Delete modal
  delBox: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 14,
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },

  // Edit modal
  editBox: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 14,
    flexShrink: 1,
    overflow: 'hidden',
  },
  editHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  editFoot: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sec: {
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  secTitle: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  secInfo: {
    fontSize: 13,
    fontWeight: '500',
  },
  outcomePicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  outcomeBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  outcomeTxt: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  ballPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  ballBtn: {
    borderWidth: 1,
    borderRadius: 6,
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ballBtnTxt: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'SpaceMono',
  },
  impact: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  impactCol: {
    flex: 1,
    gap: 5,
  },
  impactHdr: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  impactRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 1,
  },
  impactName: {
    fontSize: 12,
    flex: 1,
    marginRight: 4,
  },
  impactScore: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'SpaceMono',
  },
  impactArrow: {
    alignSelf: 'center',
    marginTop: 20,
  },
});
