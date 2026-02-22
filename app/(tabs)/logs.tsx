import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  FlatList,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useGame } from '@/contexts/GameContext';
import type {
  IntentLogEntry,
  MatchSetup,
  MatchState,
  Outcome,
  TurnLogEntry,
} from '@/contexts/GameContext';
import { useThemeColor } from '@/hooks/useThemeColor';
import { SafeScreen } from '@/components/SafeScreen';
import { TAB_BAR_BASE_HEIGHT } from '@/app/(tabs)/_layout';
import { replayLogs } from '@/engine/numericalRotation/replayLogs';

if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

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

// ─── LogRow ───────────────────────────────────────────────────────────────────

interface LogRowProps {
  log: IndexedLog;
  c: C;
  openRef: React.MutableRefObject<Swipeable | null>;
  onEdit: (l: IndexedLog) => void;
  onDelete: (l: IndexedLog) => void;
}

const LogRow = React.memo(function LogRow({ log, c, openRef, onEdit, onDelete }: LogRowProps) {
  const ref = useRef<Swipeable>(null);
  const color = outcomeColor(log.outcome, c);
  const delta = valueDelta(log);
  const deltaColor =
    log.outcome === 'POINT' ? c.success : log.outcome === 'RACE' ? c.danger : c.neutral;

  const handleOpen = useCallback(() => {
    if (openRef.current && openRef.current !== ref.current) openRef.current.close();
    openRef.current = ref.current;
  }, [openRef]);

  // Swipe RIGHT → reveals Edit (left action)
  const renderLeft = useCallback(
    (prog: Animated.AnimatedInterpolation<number>) => {
      const trans = prog.interpolate({
        inputRange: [0, 1],
        outputRange: [-68, 0],
        extrapolate: 'clamp',
      });
      return (
        <Animated.View style={[st.swipeWrap, { transform: [{ translateX: trans }] }]}>
          <Pressable
            style={[st.swipeBtn, { backgroundColor: c.warning }]}
            onPress={() => {
              ref.current?.close();
              onEdit(log);
            }}
          >
            <MaterialIcons name="edit" size={18} color="#fff" />
            <Text style={st.swipeTxt}>Edit</Text>
          </Pressable>
        </Animated.View>
      );
    },
    [c.warning, log, onEdit],
  );

  // Swipe LEFT → reveals Delete (right action)
  const renderRight = useCallback(
    (prog: Animated.AnimatedInterpolation<number>) => {
      const trans = prog.interpolate({
        inputRange: [0, 1],
        outputRange: [68, 0],
        extrapolate: 'clamp',
      });
      return (
        <Animated.View style={[st.swipeWrap, { transform: [{ translateX: trans }] }]}>
          <Pressable
            style={[st.swipeBtn, { backgroundColor: c.danger }]}
            onPress={() => {
              ref.current?.close();
              onDelete(log);
            }}
          >
            <MaterialIcons name="delete" size={18} color="#fff" />
            <Text style={st.swipeTxt}>Delete</Text>
          </Pressable>
        </Animated.View>
      );
    },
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
      <View style={[st.row, { backgroundColor: c.cardBg, borderBottomColor: c.border }]}>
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
              <Text style={[st.outcomeLbl, { color }]}>{log.outcome}</Text>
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
            </View>
          )}
          {log.outcome === 'NEXT' && log.wasEdited && (
            <View style={st.rowFoot}>
              <EditedBadge c={c} />
            </View>
          )}
        </View>
      </View>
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
  if (!log) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={st.overlay}>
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
    </Modal>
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
  const [selOutcome, setSelOutcome] = useState<Outcome>('POINT');
  const [selBall, setSelBall] = useState(1);
  const [avail, setAvail] = useState<number[]>([]);

  useEffect(() => {
    if (!log) return;
    setSelOutcome(log.outcome);
    setSelBall(log.resolvedBall);
    const idx = intents.findIndex((i) => i.id === log.id);
    const prior = intents.slice(0, idx);
    try {
      setAvail(replayLogs(setup, prior).remainingBalls);
    } catch {
      const all: number[] = [];
      for (let b = setup.startBall; b <= setup.endBall; b++) all.push(b);
      setAvail(all);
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
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <View style={st.overlay}>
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
    </Modal>
  );
}

// ─── LogsScreen ───────────────────────────────────────────────────────────────

export default function LogsScreen() {
  const { match, setup, intents, deleteLog, editLog } = useGame();
  const insets = useSafeAreaInsets();
  const pad =
    (Platform.OS === 'ios' ? TAB_BAR_BASE_HEIGHT + insets.bottom : insets.bottom) + 16;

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
  const openSwipeRef = useRef<Swipeable | null>(null);
  const prevCount = useRef(0);

  const [deleteTarget, setDeleteTarget] = useState<IndexedLog | null>(null);
  const [editTarget, setEditTarget] = useState<IndexedLog | null>(null);

  const logs = match?.logs ?? [];
  const playerCount = setup?.players.length ?? 0;

  const items = useMemo(
    () => buildListItems(logs, playerCount),
    [logs, playerCount],
  );

  // Auto-scroll to top when a new entry is added
  useEffect(() => {
    if (logs.length > prevCount.current && logs.length > 0) {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
    prevCount.current = logs.length;
  }, [logs.length]);

  const handleEdit = useCallback((l: IndexedLog) => setEditTarget(l), []);
  const handleDelete = useCallback((l: IndexedLog) => setDeleteTarget(l), []);

  const confirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    deleteLog(deleteTarget.id);
    setDeleteTarget(null);
  }, [deleteTarget, deleteLog]);

  const confirmEdit = useCallback(
    (id: string, patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>>) => {
      editLog(id, patch);
      setEditTarget(null);
    },
    [editLog],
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
          <Text style={[st.title, { color: c.text }]}>Match Logs</Text>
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
        <Text style={[st.title, { color: c.text }]}>Match Logs</Text>
        <Text style={[st.subtitle, { color: c.muted }]}>
          {logs.length} {logs.length === 1 ? 'action' : 'actions'}
        </Text>
      </View>

      {logs.length === 0 ? (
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
          removeClippedSubviews={Platform.OS === 'android'}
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
