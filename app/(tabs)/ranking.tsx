import React, { useState, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { useAnimatedValue } from '@/hooks/useAnimatedValue';
import { useGame } from '@/contexts/GameContext';
import { useHistory } from '@/contexts/HistoryContext';
import { getSortedStandings } from '@/engine/numericalRotation/replayLogs';
import { useTabBarOverlap } from '@/hooks/useTabBarOverlap';
import { useThemeColor } from '@/hooks/useThemeColor';
import { SafeScreen } from '@/components/SafeScreen';
import { BallChip } from '@/components/pool/BallChip';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { Player } from '@/engine/numericalRotation/types';
import { HamburgerButton } from '@/components/navigation/AppSideMenu';

type PlayerStats = {
  id: string;
  name: string;
  totalWins: number;
  totalPoints: number;
  gamesPlayed: number;
};


type Mode = 'match' | 'global';

const GOLD = '#FFD700';
const SILVER = '#C0C0C0';
const BRONZE = '#CD7F32';
const GOLD_BG = 'rgba(255, 215, 0, 0.07)';
const GOLD_BORDER = 'rgba(255, 215, 0, 0.35)';
const TRACK_H = 32;
const TAB_W = 100;

export default function RankingScreen() {
  const { match } = useGame();
  const { matches, playerProfiles } = useHistory();
  const listBottomPadding = useTabBarOverlap() + 16;

  const [mode, setMode] = useState<Mode>('match');
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  const fadeAnim = useAnimatedValue(1);
  const pillAnim = useAnimatedValue(0);

  // ─── Theme ───────────────────────────────────────────────────────────────
  const text = useThemeColor({}, 'text');
  const cardBg = useThemeColor({}, 'cardBackground');
  const border = useThemeColor({}, 'cardBorder');
  const muted = useThemeColor({}, 'neutral500');
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');
  const neutral100 = useThemeColor({}, 'neutral100');
  const neutral200 = useThemeColor({}, 'neutral200');

  // ─── Mode switch ──────────────────────────────────────────────────────────
  const switchMode = useCallback(
    (newMode: Mode) => {
      if (newMode === mode) return;
      Animated.parallel([
        Animated.timing(pillAnim, {
          toValue: newMode === 'match' ? 0 : 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(fadeAnim, { toValue: 0, duration: 100, useNativeDriver: true }),
          Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
        ]),
      ]).start();
      setMode(newMode);
      setExpandedPlayerId(null);
    },
    [mode, pillAnim, fadeAnim]
  );

  // ─── Match derived values ─────────────────────────────────────────────────
  const pointsRemaining = useMemo(
    () => match?.remainingBalls.reduce((s, b) => s + b, 0) ?? 0,
    [match]
  );

  const ballsRemaining = useMemo(() => match?.remainingBalls.length ?? 0, [match]);

  const sortedPlayers = useMemo<Player[]>(() => {
    if (!match) return [];
    return getSortedStandings(match.players);
  }, [match]);

  const scoredBallsByPlayer = useMemo(() => {
    const map = new Map<string, number[]>();
    if (!match) return map;
    for (const log of match.logs) {
      if (log.outcome === 'POINT') {
        map.set(log.playerId, [...(map.get(log.playerId) ?? []), log.resolvedBall]);
      }
    }
    return map;
  }, [match]);

  const raceBallsByPlayer = useMemo(() => {
    const map = new Map<string, number[]>();
    if (!match) return map;
    for (const log of match.logs) {
      if (log.outcome === 'RACE') {
        map.set(log.playerId, [...(map.get(log.playerId) ?? []), log.resolvedBall]);
      }
    }
    return map;
  }, [match]);

  const noPointBallsByPlayer = useMemo(() => {
    const map = new Map<string, number[]>();
    if (!match) return map;
    for (const log of match.logs) {
      if (log.outcome === 'NO_POINT') {
        map.set(log.playerId, [...(map.get(log.playerId) ?? []), log.resolvedBall]);
      }
    }
    return map;
  }, [match]);

  // ─── Global derived values ────────────────────────────────────────────────
  const globalStats = useMemo<PlayerStats[]>(() => {
    // Players are grouped by their saved-list id and shown with their current name.
    const nameById = new Map(playerProfiles.map((p) => [p.id, p.name]));
    const map = new Map<string, PlayerStats>();
    for (const m of matches) {
      for (const s of m.finalStandings) {
        const id = s.playerId;
        if (!map.has(id)) {
          map.set(id, { id, name: nameById.get(id) ?? s.name, totalWins: 0, totalPoints: 0, gamesPlayed: 0 });
        }
        const entry = map.get(id)!;
        entry.gamesPlayed += 1;
        entry.totalPoints += s.finalScore;
        if (s.playerId === m.winnerId) entry.totalWins += 1;
      }
    }
    return Array.from(map.values());
  }, [matches, playerProfiles]);

  const globalSorted = useMemo<PlayerStats[]>(() => {
    return [...globalStats].sort((a, b) => {
      if (b.totalWins !== a.totalWins) return b.totalWins - a.totalWins;
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return a.gamesPlayed - b.gamesPlayed;
    });
  }, [globalStats]);

  const winStreaks = useMemo(() => {
    const map = new Map<string, number>();
    if (!matches.length) return map;
    const sorted = [...matches].sort((a, b) => b.timestamp - a.timestamp);
    for (const stats of globalStats) {
      const participated = sorted.filter((m) =>
        m.finalStandings.some((p) => p.playerId === stats.id)
      );
      let streak = 0;
      for (const m of participated) {
        const entry = m.finalStandings.find((p) => p.playerId === stats.id);
        if (entry?.finalRank === 1) streak++;
        else break;
      }
      map.set(stats.id, streak);
    }
    return map;
  }, [matches, globalStats]);

  // ─── Accordion toggle ─────────────────────────────────────────────────────
  const toggleExpand = useCallback((playerId: string) => {
    // No LayoutAnimation: it is experimental on the New Architecture and can freeze Android.
    setExpandedPlayerId((prev) => (prev === playerId ? null : playerId));
  }, []);

  // ─── Segment pill position ────────────────────────────────────────────────
  const pillTranslateX = pillAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, TAB_W],
  });

  // ─── Render: Match row ────────────────────────────────────────────────────
  const renderMatchRow = useCallback(
    ({ item: player, index }: { item: Player; index: number }) => {
      const isExpanded = expandedPlayerId === player.id;
      const scored = scoredBallsByPlayer.get(player.id) ?? [];
      const raced = raceBallsByPlayer.get(player.id) ?? [];
      const noPnt = noPointBallsByPlayer.get(player.id) ?? [];
      const rankLabel = String(index + 1).padStart(2, ' ');

      return (
        <View
          style={[
            styles.matchCard,
            {
              backgroundColor: cardBg,
              borderColor: border,
              opacity: player.isEliminated ? 0.45 : 1,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => toggleExpand(player.id)}
            activeOpacity={0.75}
            style={styles.matchRow}
          >
            {/* Rank */}
            <Text style={[styles.rankNum, { color: muted }]}>{rankLabel}</Text>

            {/* Name + Out badge */}
            <View style={styles.nameBlock}>
              <Text
                style={[
                  styles.playerName,
                  { color: text },
                  player.isEliminated && styles.strikethrough,
                ]}
                numberOfLines={1}
              >
                {player.name}
              </Text>
              {player.isEliminated && (
                <View style={[styles.outBadge, { backgroundColor: danger + '25' }]}>
                  <Text style={[styles.outText, { color: danger }]}>Out</Text>
                </View>
              )}
            </View>

            {/* Score + Races */}
            <View style={styles.scoreBlock}>
              <Text style={[styles.scoreValue, { color: text }]}>{player.score}</Text>
              {player.racesCommitted > 0 && (
                <View style={[styles.racesBadge, { backgroundColor: danger + '20' }]}>
                  <Text style={[styles.racesText, { color: danger }]}>
                    {player.racesCommitted}R
                  </Text>
                </View>
              )}
            </View>

            {/* Chevron */}
            <MaterialIcons
              name={isExpanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
              size={18}
              color={muted}
            />
          </TouchableOpacity>

          {/* Accordion breakdown */}
          {isExpanded && (
            <View style={[styles.breakdown, { borderTopColor: border }]}>
              {scored.length > 0 && (
                <View style={styles.breakdownSection}>
                  <Text style={[styles.breakdownLabel, { color: muted }]}>Scored</Text>
                  <View style={styles.ballRow}>
                    {scored.map((ball, i) => (
                      <BallChip key={`s-${i}-${ball}`} number={ball} potted size="small" />
                    ))}
                  </View>
                </View>
              )}
              {raced.length > 0 && (
                <View style={styles.breakdownSection}>
                  <Text style={[styles.breakdownLabel, { color: danger }]}>Races</Text>
                  <View style={styles.ballRow}>
                    {raced.map((ball, i) => (
                      <BallChip key={`r-${i}-${ball}`} number={ball} race size="small" />
                    ))}
                  </View>
                </View>
              )}
              {noPnt.length > 0 && (
                <View style={styles.breakdownSection}>
                  <Text style={[styles.breakdownLabel, { color: danger }]}>No Point</Text>
                  <View style={styles.ballRow}>
                    {noPnt.map((ball, i) => (
                      <BallChip key={`np-${i}-${ball}`} number={ball} noPoint size="small" />
                    ))}
                  </View>
                </View>
              )}
              {scored.length === 0 && raced.length === 0 && noPnt.length === 0 && (
                <Text style={[styles.noActivity, { color: muted }]}>No activity yet</Text>
              )}
            </View>
          )}
        </View>
      );
    },
    [
      expandedPlayerId,
      scoredBallsByPlayer,
      raceBallsByPlayer,
      noPointBallsByPlayer,
      cardBg,
      border,
      muted,
      text,
      danger,
      toggleExpand,
    ]
  );

  // ─── Render: Global card ──────────────────────────────────────────────────
  const renderGlobalCard = useCallback(
    ({ item, index }: { item: PlayerStats; index: number }) => {
      const streak = winStreaks.get(item.id) ?? 0;
      const isTop = index === 0;
      const medalColor =
        index === 0 ? GOLD : index === 1 ? SILVER : index === 2 ? BRONZE : muted;
      const winRate = item.gamesPlayed > 0 ? Math.round((item.totalWins / item.gamesPlayed) * 100) : 0;

      return (
        <View
          style={[
            styles.globalCard,
            {
              backgroundColor: isTop ? GOLD_BG : cardBg,
              borderColor: isTop ? GOLD_BORDER : border,
            },
          ]}
        >
          {/* Medal / rank */}
          <View
            style={[
              styles.medalCircle,
              { backgroundColor: index < 3 ? medalColor + '28' : neutral200 },
            ]}
          >
            {index < 3 ? (
              <MaterialIcons name="emoji-events" size={20} color={medalColor} />
            ) : (
              <Text style={[styles.globalRankNum, { color: muted }]}>#{index + 1}</Text>
            )}
          </View>

          {/* Name */}
          <Text style={[styles.globalName, { color: text }]} numberOfLines={1}>
            {item.name}
          </Text>

          {/* Stats grid */}
          <View style={styles.globalStats}>
            <View style={styles.globalStat}>
              <Text style={[styles.globalStatVal, { color: text }]}>{item.totalWins}</Text>
              <Text style={[styles.globalStatLbl, { color: muted }]}>Wins</Text>
            </View>
            <View style={[styles.globalStatDivider, { backgroundColor: border }]} />
            <View style={styles.globalStat}>
              <Text style={[styles.globalStatVal, { color: text }]}>{item.gamesPlayed}</Text>
              <Text style={[styles.globalStatLbl, { color: muted }]}>Games</Text>
            </View>
            <View style={[styles.globalStatDivider, { backgroundColor: border }]} />
            <View style={styles.globalStat}>
              <Text style={[styles.globalStatVal, { color: text }]}>{item.totalPoints}</Text>
              <Text style={[styles.globalStatLbl, { color: muted }]}>Pts</Text>
            </View>
            <View style={[styles.globalStatDivider, { backgroundColor: border }]} />
            <View style={styles.globalStat}>
              <Text style={[styles.globalStatVal, { color: text }]}>{winRate}%</Text>
              <Text style={[styles.globalStatLbl, { color: muted }]}>Rate</Text>
            </View>
          </View>

          {/* Win streak */}
          {streak > 0 && (
            <View style={[styles.streakBadge, { backgroundColor: danger + '20' }]}>
              <Text style={[styles.streakText, { color: danger }]}>🔥 {streak}</Text>
            </View>
          )}
        </View>
      );
    },
    [winStreaks, muted, text, danger, cardBg, border, neutral200]
  );

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <SafeScreen edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: border }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: text }]}>Rankings</Text>
          <HamburgerButton />
        </View>

        {/* Segmented control */}
        <View
          style={[
            styles.segmentTrack,
            { backgroundColor: neutral100, borderColor: border },
          ]}
        >
          <Animated.View
            style={[
              styles.segmentPill,
              {
                backgroundColor: primary,
                transform: [{ translateX: pillTranslateX }],
              },
            ]}
          />
          <TouchableOpacity
            onPress={() => switchMode('match')}
            style={styles.segmentTab}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.segmentLabel,
                { color: mode === 'match' ? '#ffffff' : muted, fontWeight: mode === 'match' ? '700' : '500' },
              ]}
            >
              Match
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => switchMode('global')}
            style={styles.segmentTab}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.segmentLabel,
                { color: mode === 'global' ? '#ffffff' : muted, fontWeight: mode === 'global' ? '700' : '500' },
              ]}
            >
              Global
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Content (fades on mode switch) */}
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {mode === 'match' ? (
          match ? (
            <>
              {/* Live counters */}
              <View style={[styles.counters, { backgroundColor: cardBg, borderBottomColor: border }]}>
                <View style={styles.counterItem}>
                  <Text style={[styles.counterValue, { color: text }]}>{pointsRemaining}</Text>
                  <Text style={[styles.counterLabel, { color: muted }]}>POINTS LEFT</Text>
                </View>
                <View style={[styles.counterDivider, { backgroundColor: border }]} />
                <View style={styles.counterItem}>
                  <Text style={[styles.counterValue, { color: text }]}>{ballsRemaining}</Text>
                  <Text style={[styles.counterLabel, { color: muted }]}>BALLS LEFT</Text>
                </View>
              </View>

              {/* Standings */}
              <FlatList
                data={sortedPlayers}
                keyExtractor={(item) => item.id}
                renderItem={renderMatchRow}
                extraData={expandedPlayerId}
                contentContainerStyle={[styles.listPad, { paddingBottom: listBottomPadding }]}
              />
            </>
          ) : (
            <View style={styles.emptyState}>
              <MaterialIcons name="sports" size={64} color={muted} />
              <Text style={[styles.emptyTitle, { color: muted }]}>No Match in Progress</Text>
              <Text style={[styles.emptySubtext, { color: muted }]}>
                Start a match on the Live tab to see standings
              </Text>
            </View>
          )
        ) : globalSorted.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialIcons name="leaderboard" size={64} color={muted} />
            <Text style={[styles.emptyTitle, { color: muted }]}>No Leaderboard Yet</Text>
            <Text style={[styles.emptySubtext, { color: muted }]}>
              Complete matches to build the global rankings
            </Text>
          </View>
        ) : (
          <FlatList
            data={globalSorted}
            keyExtractor={(item) => item.id}
            renderItem={renderGlobalCard}
            contentContainerStyle={[styles.listPad, { paddingBottom: listBottomPadding }]}
          />
        )}
      </Animated.View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  // ─── Header ─────────────────────────────────────────────────────────────
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.5,
  },

  // ─── Segmented control ───────────────────────────────────────────────────
  segmentTrack: {
    flexDirection: 'row',
    width: TAB_W * 2,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  segmentPill: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: TAB_W,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
  },
  segmentTab: {
    width: TAB_W,
    height: TRACK_H,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '600',
  },

  // ─── Content wrapper ─────────────────────────────────────────────────────
  content: {
    flex: 1,
  },

  // ─── Live counters ────────────────────────────────────────────────────────
  counters: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    marginBottom: 4,
  },
  counterItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  counterValue: {
    fontSize: 24,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  counterLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  counterDivider: {
    width: StyleSheet.hairlineWidth,
    height: 32,
  },

  // ─── Match row ────────────────────────────────────────────────────────────
  listPad: {
    padding: 16,
  },
  matchCard: {
    borderRadius: 10,
    borderWidth: 0,
    marginBottom: 8,
    overflow: 'hidden',
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 10,
  },
  rankNum: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    width: 24,
    textAlign: 'right',
  },
  nameBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  playerName: {
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
  },
  outBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  outText: {
    fontSize: 11,
    fontWeight: '700',
  },
  scoreBlock: {
    alignItems: 'flex-end',
    gap: 3,
  },
  scoreValue: {
    fontSize: 22,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  racesBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  racesText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // ─── Accordion breakdown ─────────────────────────────────────────────────
  breakdown: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  breakdownSection: {
    gap: 8,
  },
  breakdownLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  ballRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  noActivity: {
    fontSize: 13,
    fontStyle: 'italic',
    paddingVertical: 4,
  },

  // ─── Global card ──────────────────────────────────────────────────────────
  globalCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
    gap: 12,
  },
  medalCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
    top: 16,
    left: 16,
  },
  globalRankNum: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },
  globalName: {
    fontSize: 17,
    fontWeight: '700',
    marginLeft: 52,
  },
  globalStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    marginLeft: 52,
  },
  globalStat: {
    alignItems: 'center',
    flex: 1,
  },
  globalStatVal: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  globalStatLbl: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginTop: 1,
  },
  globalStatDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },
  streakBadge: {
    alignSelf: 'flex-start',
    marginLeft: 52,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // ─── Empty state ──────────────────────────────────────────────────────────
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 48,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
