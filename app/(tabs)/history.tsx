import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import { useHistory } from '@/contexts/HistoryContext';
import type { MatchArchive, PlayerProfile } from '@/contexts/HistoryContext';
import { SafeModal, useSafeOverlayPadding } from '@/components/SafeModal';
import { useAppData } from '@/contexts/AppDataContext';
import { useGame } from '@/contexts/GameContext';
import { useTabBarOverlap } from '@/hooks/useTabBarOverlap';
import { useThemeColor } from '@/hooks/useThemeColor';
import { SafeScreen } from '@/components/SafeScreen';
import { HamburgerButton } from '@/components/navigation/AppSideMenu';
import { confirmAction } from '@/lib/dialogs';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function victoryBadgeColor(method: MatchArchive['victoryMethod'], colors: Record<string, string>) {
  switch (method) {
    case 'Final Clearance':
      return colors.primary;
    case 'Math Proof':
      return colors.accent;
    case 'Last Standing':
      return colors.warning;
  }
}

// ─── Settlement Modal ─────────────────────────────────────────────────────────

interface SettlementModalProps {
  visible: boolean;
  profile: PlayerProfile | null;
  onConfirm: () => void;
  onCancel: () => void;
}

function SettlementModal({ visible, profile, onConfirm, onCancel }: SettlementModalProps) {
  const cardBackground = useThemeColor({}, 'cardBackground');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'neutral500');
  const primaryColor = useThemeColor({}, 'primary');
  const warningColor = useThemeColor({}, 'warning');
  const borderColor = useThemeColor({}, 'cardBorder');
  const overlayPad = useSafeOverlayPadding(32);

  if (!profile) return null;

  const owed = Math.abs(profile.tokenBalance);

  return (
    <SafeModal visible={visible} transparent animationType="fade">
      <View style={[styles.modalOverlay, overlayPad]}>
        <View style={[styles.modalCard, { backgroundColor: cardBackground, borderColor }]}>
          <View style={styles.modalHeader}>
            <MaterialIcons name="account-balance-wallet" size={28} color={warningColor} />
            <Text style={[styles.modalTitle, { color: textColor }]}>Settle Balance</Text>
          </View>

          <View style={[styles.modalDivider, { backgroundColor: borderColor }]} />

          <View style={styles.settleSummary}>
            <Text style={[styles.settlePlayerName, { color: textColor }]}>{profile.name}</Text>
            <Text style={[styles.settleDetail, { color: mutedColor }]}>
              owes{' '}
              <Text style={[styles.settleAmount, { color: warningColor }]}>
                {owed} token{owed !== 1 ? 's' : ''}
              </Text>
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.settleConfirmBtn, { backgroundColor: primaryColor }]}
            onPress={onConfirm}
            activeOpacity={0.8}
          >
            <MaterialIcons name="check-circle" size={20} color="#fff" />
            <Text style={styles.settleConfirmText}>Mark Paid</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.settleCancelBtn} onPress={onCancel}>
            <Text style={[styles.settleCancelText, { color: mutedColor }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeModal>
  );
}

// ─── Match Detail Modal ───────────────────────────────────────────────────────

interface MatchDetailModalProps {
  visible: boolean;
  match: MatchArchive | null;
  matchNumber: number;
  onClose: () => void;
  onDelete: (matchId: string) => void;
}

function MatchDetailModal({
  visible,
  match,
  matchNumber,
  onClose,
  onDelete,
}: MatchDetailModalProps) {
  const [showLogs, setShowLogs] = useState(false);
  const sheetInsets = useSafeAreaInsets();
  const cardBackground = useThemeColor({}, 'cardBackground');
  const background = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'neutral500');
  const primaryColor = useThemeColor({}, 'primary');
  const dangerColor = useThemeColor({}, 'danger');
  const accentColor = useThemeColor({}, 'accent');
  const warningColor = useThemeColor({}, 'warning');
  const borderColor = useThemeColor({}, 'cardBorder');
  const neutral100 = useThemeColor({}, 'neutral100');

  if (!match) return null;

  const badgeColor = victoryBadgeColor(match.victoryMethod, {
    primary: primaryColor,
    accent: accentColor,
    warning: warningColor,
  });

  const winner = match.finalStandings.find((s) => s.playerId === match.winnerId);
  const margin =
    match.finalStandings.length >= 2
      ? match.finalStandings[0].finalScore - match.finalStandings[1].finalScore
      : 0;

  const handleDelete = async () => {
    const confirmed = await confirmAction({
      title: 'Delete Match',
      message: `Delete Match #${matchNumber}? This will permanently remove the match and recalculate all player statistics.`,
      confirmText: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    // Close the sheet first, then delete once it has gone: removing a visible
    // modal while an alert is closing can leave an invisible layer that blocks taps (iOS).
    const id = match.matchId;
    onClose();
    setTimeout(() => onDelete(id), 350);
  };

  const outcomeLabel: Record<string, string> = {
    POINT: '●',
    RACE: 'R',
    NO_POINT: '○',
    NEXT: '→',
  };

  const outcomeColor: Record<string, string> = {
    POINT: primaryColor,
    RACE: warningColor,
    NO_POINT: mutedColor,
    NEXT: accentColor,
  };

  return (
    <SafeModal visible={visible} transparent animationType="slide">
      <View style={[styles.detailOverlay, { backgroundColor: 'rgba(0,0,0,0.6)', paddingTop: sheetInsets.top + 8 }]}>
        {/* The sheet's background reaches the screen edge; its content stays above the navigation bar. */}
        <View style={[styles.detailSheet, { backgroundColor: background, paddingBottom: sheetInsets.bottom }]}>
          {/* Header */}
          <View style={[styles.detailHeader, { borderBottomColor: borderColor }]}>
            <View>
              <Text style={[styles.detailMatchNum, { color: mutedColor }]}>
                Match #{matchNumber}
              </Text>
              <View style={[styles.methodBadge, { backgroundColor: badgeColor + '22' }]}>
                <Text style={[styles.methodBadgeText, { color: badgeColor }]}>
                  {match.victoryMethod}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <MaterialIcons name="close" size={24} color={mutedColor} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.detailBody}
            contentContainerStyle={styles.detailBodyContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Winner summary */}
            <View style={[styles.winnerRow, { backgroundColor: neutral100, borderRadius: 12 }]}>
              <MaterialIcons name="emoji-events" size={28} color={primaryColor} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.detailWinnerName, { color: textColor }]}>
                  {winner?.name ?? '—'} Wins
                </Text>
                <Text style={[styles.detailWinnerSub, { color: mutedColor }]}>
                  {formatDate(match.timestamp)} · Balls {match.ballRange.start}–{match.ballRange.end}
                  {margin > 0 ? ` · +${margin} margin` : ''}
                </Text>
              </View>
            </View>

            {/* Final Standings */}
            <Text style={[styles.sectionLabel, { color: mutedColor }]}>FINAL STANDINGS</Text>
            <View style={[styles.standingsCard, { backgroundColor: cardBackground, borderColor }]}>
              {match.finalStandings
                .slice()
                .sort((a, b) => a.finalRank - b.finalRank)
                .map((s, idx) => (
                  <View
                    key={s.playerId}
                    style={[
                      styles.standingRow,
                      idx < match.finalStandings.length - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: borderColor,
                      },
                    ]}
                  >
                    <Text style={[styles.standingRank, { color: mutedColor }]}>
                      #{s.finalRank}
                    </Text>
                    <Text style={[styles.standingName, { color: textColor }]}>{s.name}</Text>
                    <View style={styles.standingStats}>
                      <Text style={[styles.standingScore, { color: textColor }]}>
                        {s.finalScore}
                      </Text>
                      {s.racesCommitted > 0 && (
                        <Text style={[styles.standingRaces, { color: warningColor }]}>
                          {s.racesCommitted}R
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
            </View>

            {/* Game Log Toggle */}
            <TouchableOpacity
              style={[styles.logToggleBtn, { borderColor, backgroundColor: neutral100 }]}
              onPress={() => setShowLogs((v) => !v)}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name={showLogs ? 'expand-less' : 'expand-more'}
                size={20}
                color={accentColor}
              />
              <Text style={[styles.logToggleText, { color: accentColor }]}>
                {showLogs ? 'Hide' : 'View'} Game Log ({match.fullLogs.length} entries)
              </Text>
            </TouchableOpacity>

            {showLogs && (
              <View style={[styles.logContainer, { backgroundColor: cardBackground, borderColor }]}>
                {match.fullLogs.map((entry, idx) => (
                  <View
                    key={entry.id}
                    style={[
                      styles.logEntry,
                      idx < match.fullLogs.length - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: borderColor,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.logOutcome,
                        { color: outcomeColor[entry.outcome] ?? mutedColor },
                      ]}
                    >
                      {outcomeLabel[entry.outcome] ?? '?'}
                    </Text>
                    <Text style={[styles.logPlayer, { color: textColor }]}>
                      {entry.playerName}
                    </Text>
                    <Text style={[styles.logBall, { color: mutedColor }]}>
                      ball {entry.resolvedBall}
                    </Text>
                    {entry.value !== 0 && (
                      <Text
                        style={[
                          styles.logValue,
                          {
                            color:
                              entry.outcome === 'RACE'
                                ? warningColor
                                : entry.outcome === 'POINT'
                                  ? primaryColor
                                  : mutedColor,
                          },
                        ]}
                      >
                        {entry.outcome === 'RACE' ? '-' : '+'}
                        {entry.value}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}

            {/* Delete */}
            <TouchableOpacity
              style={[styles.deleteBtn, { borderColor: dangerColor }]}
              onPress={handleDelete}
              activeOpacity={0.8}
            >
              <MaterialIcons name="delete-outline" size={18} color={dangerColor} />
              <Text style={[styles.deleteBtnText, { color: dangerColor }]}>Delete Match</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </SafeModal>
  );
}

// ─── Unfinished Match Card ────────────────────────────────────────────────────

function UnfinishedMatchCard() {
  const { activeMatch, clearActiveMatch } = useAppData();
  const { hydrateMatch, resetMatch } = useGame();

  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'neutral500');
  const cardBackground = useThemeColor({}, 'cardBackground');
  const warningColor = useThemeColor({}, 'warning');
  const dangerColor = useThemeColor({}, 'danger');
  const neutral100 = useThemeColor({}, 'neutral100');

  // Shows in-progress games and finished games whose result is not confirmed yet.
  if (!activeMatch) return null;

  const playerNames = activeMatch.players.map((p) => p.name).join(', ');
  const savedDate = new Date(activeMatch.timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const actionCount = activeMatch.logs.length;

  const handleResume = () => {
    hydrateMatch(activeMatch);
    router.push('/');
  };

  const handleDiscard = async () => {
    const confirmed = await confirmAction({
      title: 'Discard Match?',
      message: 'This will permanently remove the unfinished match. This cannot be undone.',
      confirmText: 'Discard',
      destructive: true,
    });
    if (!confirmed) return;
    clearActiveMatch();
    resetMatch({ keepSetup: false });
  };

  return (
    <View style={[styles.unfinishedCard, { backgroundColor: cardBackground, borderColor: warningColor + '60' }]}>
      <View style={styles.unfinishedTop}>
        <View style={[styles.unfinishedBadge, { backgroundColor: warningColor + '22' }]}>
          <MaterialIcons name="pending" size={12} color={warningColor} />
          <Text style={[styles.unfinishedBadgeText, { color: warningColor }]}>{activeMatch.isGameOver ? 'AWAITING CONFIRMATION' : 'IN PROGRESS'}</Text>
        </View>
        <Text style={[styles.unfinishedDate, { color: mutedColor }]}>{savedDate}</Text>
      </View>

      <Text style={[styles.unfinishedPlayers, { color: textColor }]} numberOfLines={1}>
        {playerNames}
      </Text>

      <View style={[styles.unfinishedMeta, { backgroundColor: neutral100, borderRadius: 8 }]}>
        <Text style={[styles.unfinishedMetaText, { color: mutedColor }]}>
          Balls {activeMatch.ballRange.start}–{activeMatch.ballRange.end}
        </Text>
        <View style={[styles.unfinishedDot, { backgroundColor: mutedColor }]} />
        <Text style={[styles.unfinishedMetaText, { color: mutedColor }]}>
          {actionCount} {actionCount === 1 ? 'action' : 'actions'}
        </Text>
      </View>

      <View style={styles.unfinishedActions}>
        <TouchableOpacity
          style={[styles.unfinishedBtn, { backgroundColor: warningColor }]}
          onPress={handleResume}
          activeOpacity={0.8}
        >
          <MaterialIcons name="play-arrow" size={16} color="#fff" />
          <Text style={styles.unfinishedBtnText}>Resume</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.unfinishedBtnOutline, { borderColor: dangerColor }]}
          onPress={handleDiscard}
          activeOpacity={0.8}
        >
          <MaterialIcons name="delete-outline" size={14} color={dangerColor} />
          <Text style={[styles.unfinishedBtnOutlineText, { color: dangerColor }]}>Discard</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function HistoryScreen() {
  const {
    matches,
    playerProfiles,
    lifetimeMatches,
    outstandingBalance,
    dominantPlayer,
    settleBalance,
    deleteMatch,
  } = useHistory();

  const { activeMatch } = useAppData();

  const listBottomPadding =
    useTabBarOverlap() + 16;

  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'neutral500');
  const primaryColor = useThemeColor({}, 'primary');
  const accentColor = useThemeColor({}, 'accent');
  const warningColor = useThemeColor({}, 'warning');
  const cardBackground = useThemeColor({}, 'cardBackground');
  const borderColor = useThemeColor({}, 'cardBorder');
  const neutral200 = useThemeColor({}, 'neutral200');

  // Modal state
  const [settlementModal, setSettlementModal] = useState<{
    visible: boolean;
    profile: PlayerProfile | null;
  }>({ visible: false, profile: null });

  const [detailModal, setDetailModal] = useState<{
    visible: boolean;
    match: MatchArchive | null;
    matchNumber: number;
  }>({ visible: false, match: null, matchNumber: 0 });

  // Sorted data (memoized)
  const sortedArchive = useMemo(
    () => [...matches].sort((a, b) => b.timestamp - a.timestamp),
    [matches],
  );

  const matchNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    [...matches]
      .sort((a, b) => a.timestamp - b.timestamp)
      .forEach((m, i) => map.set(m.matchId, i + 1));
    return map;
  }, [matches]);

  const sortedLedger = useMemo(
    () => [...playerProfiles].sort((a, b) => b.tokenBalance - a.tokenBalance),
    [playerProfiles],
  );

  // Handlers
  const handleSettleOpen = useCallback((profile: PlayerProfile) => {
    if (profile.tokenBalance >= 0) return;
    setSettlementModal({ visible: true, profile });
  }, []);

  const handleSettleConfirm = useCallback(() => {
    if (!settlementModal.profile) return;
    settleBalance(settlementModal.profile.id);
    setSettlementModal({ visible: false, profile: null });
  }, [settlementModal.profile, settleBalance]);

  const handleDetailOpen = useCallback(
    (match: MatchArchive) => {
      setDetailModal({
        visible: true,
        match,
        matchNumber: matchNumberMap.get(match.matchId) ?? 0,
      });
    },
    [matchNumberMap],
  );

  // ─── Filter Tab ──────────────────────────────────────────────────────────────

  type FilterTab = 'all' | 'completed' | 'uncompleted';
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  const hasUnfinished = activeMatch !== null;
  const hasData = lifetimeMatches > 0;

  const filteredArchive = useMemo(() => {
    if (filterTab === 'uncompleted') return [];
    return sortedArchive;
  }, [filterTab, sortedArchive]);

  const showCompletedSection = filterTab === 'all' || filterTab === 'completed';
  const showUnfinishedSection = filterTab === 'all' || filterTab === 'uncompleted';

  const FilterTabs = useCallback(
    () => (
      <View style={[styles.filterTabsRow, { backgroundColor: neutral200 }]}>
        {(['all', 'completed', 'uncompleted'] as FilterTab[]).map((tab) => {
          const active = filterTab === tab;
          const label = tab === 'all' ? 'All' : tab === 'completed' ? 'Completed' : 'Uncompleted';
          return (
            <TouchableOpacity
              key={tab}
              style={[
                styles.filterTab,
                active && { backgroundColor: cardBackground },
              ]}
              onPress={() => setFilterTab(tab)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.filterTabText,
                  { color: active ? textColor : mutedColor },
                  active && { fontWeight: '800' },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    ),
    [filterTab, cardBackground, textColor, mutedColor, neutral200],
  );

  // ─── Dashboard Cards ────────────────────────────────────────────────────────

  const DashboardCards = useCallback(
    () => (
      <View style={styles.dashRow}>
        {/* Lifetime Matches */}
        <View style={[styles.dashCard, { backgroundColor: cardBackground, borderColor }]}>
          <MaterialIcons name="history" size={20} color={accentColor} />
          <Text style={[styles.dashValue, { color: textColor }]}>{lifetimeMatches}</Text>
          <Text style={[styles.dashLabel, { color: mutedColor }]}>Matches</Text>
        </View>

        {/* Outstanding Balance */}
        <View style={[styles.dashCard, { backgroundColor: cardBackground, borderColor }]}>
          <MaterialIcons
            name="account-balance-wallet"
            size={20}
            color={outstandingBalance > 0 ? warningColor : primaryColor}
          />
          <Text
            style={[
              styles.dashValue,
              { color: outstandingBalance > 0 ? warningColor : textColor },
            ]}
          >
            {outstandingBalance}
          </Text>
          <Text style={[styles.dashLabel, { color: mutedColor }]}>Owed</Text>
        </View>

        {/* Dominant Player */}
        <View style={[styles.dashCard, { backgroundColor: cardBackground, borderColor }]}>
          <MaterialIcons name="emoji-events" size={20} color={primaryColor} />
          {dominantPlayer ? (
            <>
              <Text
                style={[styles.dashValue, { color: textColor }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {dominantPlayer.name}
              </Text>
              <Text style={[styles.dashLabel, { color: mutedColor }]}>
                {dominantPlayer.lifetimeWins}W
              </Text>
            </>
          ) : (
            <Text style={[styles.dashLabel, { color: mutedColor }]}>—</Text>
          )}
        </View>
      </View>
    ),
    [
      lifetimeMatches,
      outstandingBalance,
      dominantPlayer,
      cardBackground,
      borderColor,
      textColor,
      mutedColor,
      primaryColor,
      accentColor,
      warningColor,
    ],
  );

  // ─── Token Ledger ───────────────────────────────────────────────────────────

  const TokenLedger = useCallback(
    () => (
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: mutedColor }]}>TOKEN LEDGER</Text>
        <View style={[styles.ledgerCard, { backgroundColor: cardBackground, borderColor }]}>
          {sortedLedger.length === 0 ? (
            <Text style={[styles.emptyLedger, { color: mutedColor }]}>No players yet</Text>
          ) : (
            sortedLedger.map((profile, idx) => {
              const isDebt = profile.tokenBalance < 0;
              const balanceColor = isDebt ? warningColor : primaryColor;

              return (
                <View
                  key={profile.id}
                  style={[
                    styles.ledgerRow,
                    idx < sortedLedger.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: borderColor,
                    },
                  ]}
                >
                  {/* Status icon */}
                  <MaterialIcons
                    name={isDebt ? 'warning' : 'check-circle'}
                    size={16}
                    color={balanceColor}
                    style={styles.ledgerStatusIcon}
                  />

                  {/* Name */}
                  <Text style={[styles.ledgerName, { color: textColor }]} numberOfLines={1}>
                    {profile.name}
                  </Text>

                  {/* Balance */}
                  <Text style={[styles.ledgerBalance, { color: balanceColor }]}>
                    {profile.tokenBalance >= 0 ? '+' : ''}
                    {profile.tokenBalance}
                  </Text>

                  {/* Wallet button */}
                  <TouchableOpacity
                    style={[
                      styles.walletBtn,
                      {
                        backgroundColor: isDebt ? warningColor + '22' : neutral200,
                        opacity: isDebt ? 1 : 0.4,
                      },
                    ]}
                    onPress={() => handleSettleOpen(profile)}
                    disabled={!isDebt}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <MaterialIcons
                      name="account-balance-wallet"
                      size={16}
                      color={isDebt ? warningColor : mutedColor}
                    />
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </View>
      </View>
    ),
    [
      sortedLedger,
      cardBackground,
      borderColor,
      textColor,
      mutedColor,
      primaryColor,
      warningColor,
      neutral200,
      handleSettleOpen,
    ],
  );

  // ─── List Header ─────────────────────────────────────────────────────────────

  const ListHeader = useCallback(
    () => (
      <View>
        <View style={styles.screenHeader}>
          <Text style={[styles.screenTitle, { color: textColor }]}>History</Text>
          <HamburgerButton />
        </View>

        <FilterTabs />

        {showUnfinishedSection && hasUnfinished && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: mutedColor }]}>UNFINISHED MATCHES</Text>
            <UnfinishedMatchCard />
          </View>
        )}

        {showCompletedSection && hasData && (
          <>
            <DashboardCards />
            <TokenLedger />
            <Text style={[styles.sectionTitle, { color: mutedColor, marginHorizontal: 16 }]}>
              COMPLETED MATCHES
            </Text>
          </>
        )}
      </View>
    ),
    [
      hasData,
      hasUnfinished,
      showUnfinishedSection,
      showCompletedSection,
      textColor,
      mutedColor,
      FilterTabs,
      DashboardCards,
      TokenLedger,
    ],
  );

  // ─── Match Card ───────────────────────────────────────────────────────────

  const renderMatch = useCallback(
    ({ item }: { item: MatchArchive }) => {
      const matchNum = matchNumberMap.get(item.matchId) ?? 0;
      const winner = item.finalStandings.find((s) => s.playerId === item.winnerId);
      const margin =
        item.finalStandings.length >= 2
          ? item.finalStandings[0].finalScore - item.finalStandings[1].finalScore
          : 0;

      const badgeColor = victoryBadgeColor(item.victoryMethod, {
        primary: primaryColor,
        accent: accentColor,
        warning: warningColor,
      });

      return (
        <TouchableOpacity
          style={[styles.matchCard, { backgroundColor: cardBackground, borderColor }]}
          onPress={() => handleDetailOpen(item)}
          activeOpacity={0.75}
        >
          <View style={styles.matchCardTop}>
            <View style={styles.matchCardLeft}>
              <Text style={[styles.matchCardNum, { color: mutedColor }]}>Match #{matchNum}</Text>
              <Text style={[styles.matchCardWinner, { color: textColor }]}>
                {winner?.name ?? '—'} Wins
              </Text>
            </View>

            <View style={styles.matchCardRight}>
              <View style={[styles.methodPill, { backgroundColor: badgeColor + '22' }]}>
                <Text style={[styles.methodPillText, { color: badgeColor }]}>
                  {item.victoryMethod}
                </Text>
              </View>
              <Text style={[styles.matchCardDate, { color: mutedColor }]}>
                {formatShortDate(item.timestamp)}
              </Text>
            </View>
          </View>

          <View style={[styles.matchCardDivider, { backgroundColor: borderColor }]} />

          <View style={styles.matchCardBottom}>
            <Text style={[styles.matchCardMeta, { color: mutedColor }]}>
              Balls {item.ballRange.start}–{item.ballRange.end}
            </Text>
            {margin > 0 && (
              <Text style={[styles.matchCardMeta, { color: primaryColor, fontWeight: '700' }]}>
                +{margin} margin
              </Text>
            )}
            <MaterialIcons
              name="chevron-right"
              size={16}
              color={mutedColor}
              style={styles.matchCardChevron}
            />
          </View>
        </TouchableOpacity>
      );
    },
    [
      matchNumberMap,
      cardBackground,
      borderColor,
      textColor,
      mutedColor,
      primaryColor,
      accentColor,
      warningColor,
      handleDetailOpen,
    ],
  );

  // ─── Empty State ──────────────────────────────────────────────────────────

  const EmptyState = useCallback(
    () => {
      const isUncompletedFilter = filterTab === 'uncompleted';
      const isCompletedFilter = filterTab === 'completed';
      return (
        <View style={styles.emptyState}>
          <View style={[styles.emptyIconRing, { borderColor: neutral200 }]}>
            <MaterialIcons
              name={isUncompletedFilter ? 'pending' : 'history'}
              size={48}
              color={mutedColor}
            />
          </View>
          <Text style={[styles.emptyTitle, { color: textColor }]}>
            {isUncompletedFilter
              ? 'No Unfinished Match'
              : isCompletedFilter
              ? 'No Completed Matches'
              : 'Archive Empty'}
          </Text>
          <Text style={[styles.emptySubtext, { color: mutedColor }]}>
            {isUncompletedFilter
              ? 'There is no match currently in progress.'
              : isCompletedFilter
              ? 'Complete a match to see it here.'
              : 'Complete a match to start tracking your history, stats, and token balances.'}
          </Text>
        </View>
      );
    },
    [filterTab, textColor, mutedColor, neutral200],
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  const showEmptyState =
    !hasData && !hasUnfinished
    || (filterTab === 'completed' && !hasData)
    || (filterTab === 'uncompleted' && !hasUnfinished);

  const listData = showCompletedSection && hasData ? filteredArchive : [];

  return (
    <SafeScreen edges={['top']}>
      <FlatList
        data={listData}
        keyExtractor={(item) => item.matchId}
        renderItem={renderMatch}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={showEmptyState ? EmptyState : undefined}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: listBottomPadding },
          showEmptyState && styles.listContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
      />

      <SettlementModal
        visible={settlementModal.visible}
        profile={settlementModal.profile}
        onConfirm={handleSettleConfirm}
        onCancel={() => setSettlementModal({ visible: false, profile: null })}
      />

      <MatchDetailModal
        visible={detailModal.visible}
        match={detailModal.match}
        matchNumber={detailModal.matchNumber}
        onClose={() => setDetailModal({ visible: false, match: null, matchNumber: 0 })}
        onDelete={deleteMatch}
      />
    </SafeScreen>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 24,
  },
  listContentEmpty: {
    flexGrow: 1,
  },

  // Screen Header
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '900',
  },

  // Filter Tabs
  filterTabsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Unfinished match card
  unfinishedCard: {
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  unfinishedTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unfinishedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  unfinishedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  unfinishedDate: {
    fontSize: 11,
  },
  unfinishedPlayers: {
    fontSize: 15,
    fontWeight: '700',
  },
  unfinishedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  unfinishedMetaText: {
    fontSize: 12,
    fontWeight: '500',
  },
  unfinishedDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    opacity: 0.5,
  },
  unfinishedActions: {
    flexDirection: 'row',
    gap: 8,
  },
  unfinishedBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  unfinishedBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  unfinishedBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  unfinishedBtnOutlineText: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },

  // Dashboard
  dashRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  dashCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 4,
    minHeight: 80,
    justifyContent: 'center',
  },
  dashValue: {
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  dashLabel: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    textAlign: 'center',
  },

  // Sections
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
    paddingHorizontal: 16,
  },

  // Ledger
  ledgerCard: {
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 52,
    gap: 8,
  },
  ledgerStatusIcon: {
    width: 20,
  },
  ledgerName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  ledgerBalance: {
    fontSize: 16,
    fontWeight: '900',
    minWidth: 40,
    textAlign: 'right',
  },
  walletBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyLedger: {
    textAlign: 'center',
    padding: 20,
    fontSize: 13,
  },

  // Match Cards
  matchCard: {
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 48,
  },
  matchCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 14,
    paddingBottom: 10,
    gap: 12,
  },
  matchCardLeft: {
    flex: 1,
  },
  matchCardRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  matchCardNum: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  matchCardWinner: {
    fontSize: 15,
    fontWeight: '800',
  },
  matchCardDate: {
    fontSize: 11,
  },
  methodPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  methodPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  matchCardDivider: {
    height: 1,
    marginHorizontal: 14,
  },
  matchCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  matchCardMeta: {
    fontSize: 12,
  },
  matchCardChevron: {
    marginLeft: 'auto',
  },

  // Empty State
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    gap: 16,
  },
  emptyIconRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  emptySubtext: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },

  // Settlement Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  modalDivider: {
    height: 1,
    width: '100%',
    marginBottom: 20,
  },
  settleSummary: {
    alignItems: 'center',
    marginBottom: 24,
    gap: 6,
  },
  settlePlayerName: {
    fontSize: 22,
    fontWeight: '900',
  },
  settleDetail: {
    fontSize: 14,
  },
  settleAmount: {
    fontWeight: '800',
    fontSize: 14,
  },
  settleConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 14,
    width: '100%',
    justifyContent: 'center',
    marginBottom: 10,
  },
  settleConfirmText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  settleCancelBtn: {
    paddingVertical: 10,
  },
  settleCancelText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Match Detail Modal
  detailOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  detailSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    paddingTop: 16,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 12,
  },
  detailMatchNum: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  methodBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  methodBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 2,
    marginTop: 2,
  },
  detailBody: {
    flex: 1,
  },
  detailBodyContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  winnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  detailWinnerName: {
    fontSize: 18,
    fontWeight: '900',
  },
  detailWinnerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 4,
  },
  standingsCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  standingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  standingRank: {
    fontSize: 12,
    fontWeight: '700',
    width: 28,
  },
  standingName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  standingStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  standingScore: {
    fontSize: 18,
    fontWeight: '900',
  },
  standingRaces: {
    fontSize: 12,
    fontWeight: '700',
  },
  logToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  logToggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  logContainer: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  logEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  logOutcome: {
    fontSize: 14,
    fontWeight: '900',
    width: 16,
    textAlign: 'center',
  },
  logPlayer: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  logBall: {
    fontSize: 12,
  },
  logValue: {
    fontSize: 13,
    fontWeight: '800',
    minWidth: 30,
    textAlign: 'right',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    marginTop: 8,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
