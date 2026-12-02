import type { IntentLogEntry, MatchSetup, MatchState, Outcome, Player, TurnLogEntry } from './types';

function makeBallRange(startBall: number, endBall: number): number[] {
  const start = Math.min(startBall, endBall);
  const end = Math.max(startBall, endBall);
  const balls: number[] = [];
  for (let n = start; n <= end; n++) balls.push(n);
  return balls;
}

function sum(nums: number[]): number {
  let total = 0;
  for (const n of nums) total += n;
  return total;
}

function minOrNull(nums: number[]): number | null {
  if (nums.length === 0) return null;
  let m = nums[0];
  for (let i = 1; i < nums.length; i++) m = Math.min(m, nums[i]);
  return m;
}

function removeBallOnce(remaining: number[], resolvedBall: number): number[] {
  const idx = remaining.indexOf(resolvedBall);
  if (idx === -1) return remaining;
  return [...remaining.slice(0, idx), ...remaining.slice(idx + 1)];
}

function computeWinnerId(players: Player[]): string | null {
  if (players.length === 0) return null;
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.racesCommitted !== b.racesCommitted) return a.racesCommitted - b.racesCommitted;
    return a.originalIndex - b.originalIndex;
  });
  return sorted[0]?.id ?? null;
}

function applyEliminationMathProof(players: Player[], remainingBalls: number[]): Player[] {
  const remainingTotal = sum(remainingBalls);
  const nonElim = players.filter((p) => !p.isEliminated);
  const leaderScore = nonElim.length === 0 ? -Infinity : Math.max(...nonElim.map((p) => p.score));

  return players.map((p) => {
    if (p.isEliminated) return p;
    const maxPossible = p.score + remainingTotal;
    if (maxPossible < leaderScore) return { ...p, isEliminated: true };
    return p;
  });
}

function advanceToNextEligibleIndex(players: Player[], currentIndex: number): number {
  if (players.length === 0) return 0;
  const nonElimCount = players.reduce((acc, p) => acc + (p.isEliminated ? 0 : 1), 0);
  if (nonElimCount === 0) return currentIndex;

  let next = (currentIndex + 1) % players.length;
  while (players[next]?.isEliminated) next = (next + 1) % players.length;
  return next;
}

function ensureCurrentPlayerNotEliminated(players: Player[], currentIndex: number): number {
  if (players.length === 0) return 0;
  if (!players[currentIndex]?.isEliminated) return currentIndex;
  // If current player got eliminated by math proof, advance.
  return advanceToNextEligibleIndex(players, currentIndex);
}

function shouldGameEnd(players: Player[], remainingBalls: number[]): boolean {
  if (remainingBalls.length === 0) return true; // final clearance
  const nonElimCount = players.reduce((acc, p) => acc + (p.isEliminated ? 0 : 1), 0);
  if (nonElimCount <= 1) return true; // last one standing / math proof collapse
  return false;
}

function normalizeIntentsChronologically(intents: IntentLogEntry[]): IntentLogEntry[] {
  return intents
    .map((entry, originalOrder) => ({ entry, originalOrder }))
    .sort((a, b) => (a.entry.timestamp !== b.entry.timestamp ? a.entry.timestamp - b.entry.timestamp : a.originalOrder - b.originalOrder))
    .map((x) => x.entry);
}

function computeValue(entry: IntentLogEntry): number {
  if (entry.outcome === 'NEXT') return 0;
  return entry.value ?? entry.resolvedBall;
}

export function replayLogs(setup: MatchSetup, intents: IntentLogEntry[]): MatchState {
  const basePlayers: Player[] = setup.players.map((p) => ({
    id: p.id,
    name: p.name,
    originalIndex: p.originalIndex,
    score: 0,
    racesCommitted: 0,
    isEliminated: false,
  }));

  let players: Player[] = basePlayers;
  let remainingBalls = makeBallRange(setup.startBall, setup.endBall);
  let activeBall = minOrNull(remainingBalls);
  let currentPlayerIndex = 0;
  const logs: TurnLogEntry[] = [];
  let isGameOver = false;
  let winnerId: string | null = null;

  const chron = normalizeIntentsChronologically(intents);

  for (const intent of chron) {
    if (isGameOver) break;
    if (players.length === 0) break;

    // Honour manual player-selection override when present.
    if (
      intent.playerIndexOverride !== undefined &&
      intent.playerIndexOverride >= 0 &&
      intent.playerIndexOverride < players.length &&
      !players[intent.playerIndexOverride]?.isEliminated
    ) {
      currentPlayerIndex = intent.playerIndexOverride;
    }

    // Ensure we never land on an eliminated player.
    currentPlayerIndex = ensureCurrentPlayerNotEliminated(players, currentPlayerIndex);

    const actor = players[currentPlayerIndex];
    const computedTargetBall = activeBall ?? intent.targetBall;

    const resolvedBall = intent.resolvedBall;
    const value = computeValue(intent);

    // Apply outcome rules.
    switch (intent.outcome as Outcome) {
      case 'POINT': {
        players = players.map((p, idx) => (idx === currentPlayerIndex ? { ...p, score: p.score + value } : p));
        remainingBalls = removeBallOnce(remainingBalls, resolvedBall);
        break; // keeps turn
      }
      case 'NO_POINT': {
        remainingBalls = removeBallOnce(remainingBalls, resolvedBall);
        break;
      }
      case 'RACE': {
        players = players.map((p, idx) =>
          idx === currentPlayerIndex ? { ...p, score: p.score - value, racesCommitted: p.racesCommitted + 1 } : p
        );
        break;
      }
      case 'NEXT': {
        break;
      }
    }

    // Active ball rule (smallest remaining).
    activeBall = minOrNull(remainingBalls);

    // Elimination proof.
    players = applyEliminationMathProof(players, remainingBalls);

    // Rotation (after elimination update), except for POINT (keeps turn).
    if (intent.outcome !== 'POINT') {
      currentPlayerIndex = advanceToNextEligibleIndex(players, currentPlayerIndex);
    } else {
      currentPlayerIndex = ensureCurrentPlayerNotEliminated(players, currentPlayerIndex);
    }

    logs.push({
      id: intent.id,
      timestamp: intent.timestamp,
      playerId: actor.id,
      playerName: actor.name,
      targetBall: computedTargetBall ?? resolvedBall,
      resolvedBall,
      outcome: intent.outcome,
      value,
      wasEdited: intent.wasEdited,
      manualOverride: intent.manualOverride,
    });

    // Win conditions.
    if (shouldGameEnd(players, remainingBalls)) {
      isGameOver = true;
      winnerId = computeWinnerId(players);
    }
  }

  // If game is over due to initial setup edge cases, compute a winner deterministically.
  if (!winnerId && isGameOver) winnerId = computeWinnerId(players);

  // Keep currentPlayerIndex safe even after game over.
  currentPlayerIndex = ensureCurrentPlayerNotEliminated(players, currentPlayerIndex);

  return {
    players,
    remainingBalls,
    activeBall,
    currentPlayerIndex,
    logs,
    isGameOver,
    winnerId,
  };
}

export function getSortedStandings(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.racesCommitted !== b.racesCommitted) return a.racesCommitted - b.racesCommitted;
    return a.originalIndex - b.originalIndex;
  });
}

export function validateIntentLog(setup: MatchSetup, intents: IntentLogEntry[]): boolean {
  let remainingBalls = makeBallRange(setup.startBall, setup.endBall);
  const chron = normalizeIntentsChronologically(intents);

  for (const intent of chron) {
    if (intent.outcome === 'NEXT') continue;
    if (intent.outcome === 'RACE') continue; // Manual races can use any ball in range

    if (!remainingBalls.includes(intent.resolvedBall)) return false;

    if (intent.outcome === 'POINT' || intent.outcome === 'NO_POINT') {
      remainingBalls = removeBallOnce(remainingBalls, intent.resolvedBall);
    }
  }

  return true;
}

