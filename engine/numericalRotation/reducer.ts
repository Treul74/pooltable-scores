import { getSortedStandings, replayLogs, validateIntentLog } from './replayLogs';
import type { IntentLogEntry, MatchSetup, MatchState, Outcome, Player } from './types';

export type MatchEngineState = {
  matchId: string | null;
  startedAt: number | null;
  setup: MatchSetup | null;
  intents: IntentLogEntry[];
  match: MatchState | null;
  finalStandingsSnapshot: Player[] | null;
  /** Pending manual player index set by FORCE_PLAYER; consumed on next ADD_LOG. */
  pendingManualIndex: number | null;
  /**
   * True once the user has confirmed the result of a finished game. Until then a
   * game that reached its end (match.isGameOver) can still be corrected: undo,
   * edit or delete entries. Only a concluded game is archived to History.
   */
  isConcluded: boolean;
};

export type StartMatchPayload = {
  startBall: number;
  endBall: number;
  players: { id: string; name: string }[];
};

export type MatchEngineAction =
  | { type: 'START_MATCH'; payload: StartMatchPayload }
  | { type: 'HYDRATE_MATCH'; payload: { matchId: string; startedAt: number; setup: MatchSetup; intents: IntentLogEntry[] } }
  | { type: 'ADD_LOG'; payload: { outcome: Outcome; resolvedBall?: number; timestamp?: number } }
  | { type: 'DELETE_LOG'; payload: { id: string } }
  | { type: 'EDIT_LOG'; payload: { id: string; patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>> } }
  | { type: 'UNDO' }
  | { type: 'RESET_MATCH'; payload?: { keepSetup?: boolean } }
  | { type: 'NEXT_MATCH' }
  | { type: 'FORCE_PLAYER'; payload: { index: number } }
  | { type: 'ADD_MANUAL_RACE'; payload: { playerIndex: number; resolvedBall: number } }
  | { type: 'CONCLUDE_MATCH' }
  | { type: 'REOPEN_MATCH' };

export const initialMatchEngineState: MatchEngineState = {
  matchId: null,
  startedAt: null,
  setup: null,
  intents: [],
  match: null,
  finalStandingsSnapshot: null,
  pendingManualIndex: null,
  isConcluded: false,
};

/** Random unique id (log entries and matches). Replay order comes from timestamps, not ids. */
function createId(): string {
  const anyCrypto = (globalThis as unknown as { crypto?: { randomUUID?: () => string } }).crypto;
  if (anyCrypto?.randomUUID) return anyCrypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildSetup(payload: StartMatchPayload): MatchSetup {
  return {
    startBall: payload.startBall,
    endBall: payload.endBall,
    players: payload.players.map((p, idx) => ({
      id: p.id,
      name: p.name,
      originalIndex: idx,
    })),
  };
}

function canUseBall(match: MatchState | null, ball: number): boolean {
  if (!match) return false;
  return match.remainingBalls.includes(ball);
}

function computeDefaultResolvedBall(match: MatchState | null): number | null {
  if (!match) return null;
  return match.activeBall;
}

export function matchEngineReducer(state: MatchEngineState, action: MatchEngineAction): MatchEngineState {
  switch (action.type) {
    case 'START_MATCH': {
      const matchId = createId();
      const startedAt = Date.now();
      const setup = buildSetup(action.payload);
      const intents: IntentLogEntry[] = [];
      const match = replayLogs(setup, intents);
      return { matchId, startedAt, setup, intents, match, finalStandingsSnapshot: null, pendingManualIndex: null, isConcluded: false };
    }

    case 'HYDRATE_MATCH': {
      const { matchId, startedAt, setup, intents } = action.payload;
      const match = replayLogs(setup, intents);
      return { matchId, startedAt, setup, intents, match, finalStandingsSnapshot: null, pendingManualIndex: null, isConcluded: false };
    }

    case 'ADD_LOG': {
      if (!state.setup || !state.match) return state;
      if (state.match.isGameOver) return state;

      const now = action.payload.timestamp ?? Date.now();
      const targetBall = state.match.activeBall ?? state.setup.startBall;
      const resolvedBall = action.payload.resolvedBall ?? computeDefaultResolvedBall(state.match) ?? targetBall;
      const outcome = action.payload.outcome;

      // Guardrail: every outcome except NEXT must use a ball that is still on the table.
      if (outcome !== 'NEXT' && !canUseBall(state.match, resolvedBall)) return state;

      const value = outcome === 'NEXT' ? 0 : resolvedBall;

      const intent: IntentLogEntry = {
        id: createId(),
        timestamp: now,
        targetBall,
        resolvedBall,
        outcome,
        value,
        wasEdited: false,
      };

      // Inject manual player override if one is pending.
      if (state.pendingManualIndex !== null) {
        intent.playerIndexOverride = state.pendingManualIndex;
      }

      const nextIntents: IntentLogEntry[] = [...state.intents, intent];
      const match = replayLogs(state.setup, nextIntents);
      return { ...state, intents: nextIntents, match, pendingManualIndex: null };
    }

    case 'DELETE_LOG': {
      if (!state.setup || state.isConcluded) return state;
      const nextIntents = state.intents.filter((l) => l.id !== action.payload.id);
      if (!validateIntentLog(state.setup, nextIntents)) return state;
      const match = replayLogs(state.setup, nextIntents);
      return { ...state, intents: nextIntents, match, pendingManualIndex: null };
    }

    case 'EDIT_LOG': {
      if (!state.setup || state.isConcluded) return state;
      const nextIntents = state.intents.map((l) =>
        l.id === action.payload.id
          ? {
            ...l,
            ...action.payload.patch,
            wasEdited: true,
          }
          : l
      );
      if (!validateIntentLog(state.setup, nextIntents)) return state;
      const match = replayLogs(state.setup, nextIntents);
      return { ...state, intents: nextIntents, match };
    }

    case 'UNDO': {
      if (!state.setup || state.isConcluded) return state;
      if (state.intents.length === 0) return state;
      const nextIntents = state.intents.slice(0, -1);
      const match = replayLogs(state.setup, nextIntents);
      return { ...state, intents: nextIntents, match, pendingManualIndex: null };
    }

    case 'RESET_MATCH': {
      const keepSetup = action.payload?.keepSetup ?? false;
      if (!keepSetup) return { ...initialMatchEngineState };
      if (!state.setup) return state;
      // When keeping setup, we clear the match engine state (match, intents, matchId, startedAt)
      // but preserve state.setup so the Setup UI can pre-fill it.
      return {
        ...initialMatchEngineState,
        setup: state.setup
      };
    }

    case 'NEXT_MATCH': {
      if (!state.setup || !state.match) return state;
      if (!state.match.isGameOver || !state.isConcluded) return state;

      const matchId = createId();
      const startedAt = Date.now();
      const snapshot = getSortedStandings(state.match.players);
      const nextPlayers = snapshot.map((p) => ({ id: p.id, name: p.name }));
      const setup = buildSetup({ startBall: state.setup.startBall, endBall: state.setup.endBall, players: nextPlayers });
      const intents: IntentLogEntry[] = [];
      const match = replayLogs(setup, intents);

      return { matchId, startedAt, setup, intents, match, finalStandingsSnapshot: snapshot, pendingManualIndex: null, isConcluded: false };
    }

    case 'FORCE_PLAYER': {
      if (!state.match || state.match.isGameOver) return state;
      const { index } = action.payload;
      if (index < 0 || index >= state.match.players.length) return state;
      if (state.match.players[index]?.isEliminated) return state;
      // Update the visible currentPlayerIndex immediately for responsive UI feedback.
      const updatedMatch = { ...state.match, currentPlayerIndex: index };
      return { ...state, match: updatedMatch, pendingManualIndex: index };
    }

    case 'ADD_MANUAL_RACE': {
      if (!state.setup || !state.match || state.match.isGameOver) return state;
      const { playerIndex, resolvedBall } = action.payload;

      const intent: IntentLogEntry = {
        id: createId(),
        timestamp: Date.now(),
        targetBall: state.match.activeBall ?? state.setup.startBall,
        resolvedBall,
        outcome: 'RACE',
        value: resolvedBall,
        wasEdited: false,
        playerIndexOverride: playerIndex,
        manualOverride: true,
      };

      const nextIntents: IntentLogEntry[] = [...state.intents, intent];
      const match = replayLogs(state.setup, nextIntents);
      return { ...state, intents: nextIntents, match };
    }

    case 'CONCLUDE_MATCH': {
      // Only a finished game can be concluded.
      if (!state.match?.isGameOver || state.isConcluded) return state;
      return { ...state, isConcluded: true };
    }

    case 'REOPEN_MATCH': {
      if (!state.isConcluded) return state;
      return { ...state, isConcluded: false };
    }

    default:
      return state;
  }
}

