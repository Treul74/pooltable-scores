import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '@/contexts/GameContext';
import { useHistory } from '@/contexts/HistoryContext';
import type { VictoryMethod } from '@/contexts/HistoryContext';
import { GameSetup } from '@/components/pool/GameSetup';
import { BallStrip } from '@/components/pool/BallStrip';
import { PlayerCard } from '@/components/pool/PlayerCard';
import { ScoringPanel } from '@/components/pool/ScoringPanel';
import { EndGameOverlay } from '@/components/pool/EndGameOverlay';
import { useThemeColor } from '@/hooks/useThemeColor';
import { TAB_BAR_BASE_HEIGHT } from '@/app/(tabs)/_layout';
import { router } from 'expo-router';
import type { MatchState } from '@/engine/numericalRotation/types';

function deriveVictoryMethod(match: MatchState): VictoryMethod {
  if (match.remainingBalls.length === 0) return 'Final Clearance';
  const eliminated = match.players.filter((p) => p.isEliminated);
  const nonElimCount = match.players.length - eliminated.length;
  if (nonElimCount <= 1 && eliminated.length > 0) return 'Math Proof';
  return 'Last Standing';
}

export default function LiveScreen() {
  const {
    match,
    setup,
    startMatch,
    point,
    race,
    noPoint,
    next,
    undo,
    resetMatch,
    nextMatch,
  } = useGame();

  const { archiveMatch } = useHistory();

  const backgroundColor = useThemeColor({}, 'background');
  const insets = useSafeAreaInsets();
  const scrollBottomPadding =
    (Platform.OS === 'ios' ? TAB_BAR_BASE_HEIGHT + insets.bottom : insets.bottom) + 16;

  const [selectedBall, setSelectedBall] = useState<number | null>(null);

  // Prevents archiving the same match end more than once.
  const hasArchivedRef = useRef(false);

  useEffect(() => {
    if (!match?.isGameOver) {
      hasArchivedRef.current = false;
      return;
    }
    if (hasArchivedRef.current) return;
    if (!match.winnerId || !setup) return;

    hasArchivedRef.current = true;
    archiveMatch({
      winnerId: match.winnerId,
      victoryMethod: deriveVictoryMethod(match),
      ballRange: { start: setup.startBall, end: setup.endBall },
      players: [...match.players],
      logs: [...match.logs],
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.isGameOver, match?.winnerId]);

  const handleStartGame = (startBall: number, endBall: number, playerNames: string[]) => {
    startMatch(startBall, endBall, playerNames);
  };

  const handleNewMatch = () => {
    resetMatch({ keepSetup: false });
  };

  const handleViewLogs = () => {
    router.push('/logs');
  };

  useEffect(() => {
    if (!match) {
      setSelectedBall(null);
      return;
    }

    if (match.activeBall === null) {
      setSelectedBall(null);
      return;
    }

    if (selectedBall === null) {
      setSelectedBall(match.activeBall);
      return;
    }

    if (!match.remainingBalls.includes(selectedBall)) {
      setSelectedBall(match.activeBall);
    }
  }, [match, match?.activeBall, match?.remainingBalls, selectedBall]);

  const perPlayerChips = useMemo(() => {
    if (!match) return new Map<string, { points: number[]; races: number[] }>();
    const map = new Map<string, { points: number[]; races: number[] }>();
    for (const p of match.players) map.set(p.id, { points: [], races: [] });
    for (const log of match.logs) {
      const entry = map.get(log.playerId);
      if (!entry) continue;
      if (log.outcome === 'POINT') entry.points.push(log.resolvedBall);
      if (log.outcome === 'RACE') entry.races.push(log.resolvedBall);
    }
    return map;
  }, [match]);

  if (!match) {
    return <GameSetup onStartGame={handleStartGame} />;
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
            isActive={index === match.currentPlayerIndex}
            isEliminated={player.isEliminated}
          />
        ))}
      </ScrollView>

      <ScoringPanel
        onPoint={() => {
          if (selectedBall === null) return;
          point(selectedBall);
        }}
        onRace={() => {
          if (selectedBall === null) return;
          race(selectedBall);
        }}
        onNoPoint={() => {
          if (selectedBall === null) return;
          noPoint(selectedBall);
        }}
        onNext={() => next()}
        onUndo={() => undo()}
        disabled={scoringDisabled}
        canUndo={match.logs.length > 0}
      />

      <EndGameOverlay
        visible={match.isGameOver}
        players={match.players}
        winnerId={match.winnerId}
        onNextMatch={() => nextMatch()}
        onNewMatch={handleNewMatch}
        onViewLogs={handleViewLogs}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  playersContainer: {
    flex: 1,
  },
  playersContent: {
    padding: 16,
    paddingTop: 12,
  },
});
