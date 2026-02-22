import type { IntentLogEntry, MatchSetup, MatchState, Outcome, Player } from './types';
import { getSortedStandings, replayLogs, validateIntentLog } from './replayLogs';

export type MatchEngineState = {
  setup: MatchSetup | null;
  intents: IntentLogEntry[];
  match: MatchState | null;
  finalStandingsSnapshot: Player[] | null;
};

export type StartMatchPayload = {
  startBall: number;
  endBall: number;
  players: { id: string; name: string }[];
};

export type MatchEngineAction =
  | { type: 'START_MATCH'; payload: StartMatchPayload }
  | { type: 'ADD_LOG'; payload: { outcome: Outcome; resolvedBall?: number; timestamp?: number } }
  | { type: 'DELETE_LOG'; payload: { id: string } }
  | { type: 'EDIT_LOG'; payload: { id: string; patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>> } }
  | { type: 'UNDO' }
  | { type: 'RESET_MATCH'; payload?: { keepSetup?: boolean } }
  | { type: 'NEXT_MATCH' };

export const initialMatchEngineState: MatchEngineState = {
  setup: null,
  intents: [],
  match: null,
  finalStandingsSnapshot: null,
};

function createId(): string {
  // Determinism does not require stable IDs; replay is driven by chronological order.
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
      const setup = buildSetup(action.payload);
      const intents: IntentLogEntry[] = [];
      const match = replayLogs(setup, intents);
      return { setup, intents, match, finalStandingsSnapshot: null };
    }

    case 'ADD_LOG': {
      if (!state.setup || !state.match) return state;
      if (state.match.isGameOver) return state;

      const now = action.payload.timestamp ?? Date.now();
      const targetBall = state.match.activeBall ?? state.setup.startBall;
      const resolvedBall = action.payload.resolvedBall ?? computeDefaultResolvedBall(state.match) ?? targetBall;
      const outcome = action.payload.outcome;

      // Guardrails: prevent impossible ball usage for outcomes that reference a ball.
      if (outcome !== 'NEXT' && !canUseBall(state.match, resolvedBall)) return state;
      if ((outcome === 'POINT' || outcome === 'NO_POINT') && !canUseBall(state.match, resolvedBall)) return state;

      const value = outcome === 'NEXT' ? 0 : resolvedBall;

      const nextIntents: IntentLogEntry[] = [
        ...state.intents,
        {
          id: createId(),
          timestamp: now,
          targetBall,
          resolvedBall,
          outcome,
          value,
          wasEdited: false,
        },
      ];

      const match = replayLogs(state.setup, nextIntents);
      return { ...state, intents: nextIntents, match };
    }

    case 'DELETE_LOG': {
      if (!state.setup) return state;
      const nextIntents = state.intents.filter((l) => l.id !== action.payload.id);
      if (!validateIntentLog(state.setup, nextIntents)) return state;
      const match = state.setup ? replayLogs(state.setup, nextIntents) : null;
      return { ...state, intents: nextIntents, match };
    }

    case 'EDIT_LOG': {
      if (!state.setup) return state;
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
      if (!state.setup) return state;
      if (state.intents.length === 0) return state;
      const nextIntents = state.intents.slice(0, -1);
      const match = replayLogs(state.setup, nextIntents);
      return { ...state, intents: nextIntents, match };
    }

    case 'RESET_MATCH': {
      const keepSetup = action.payload?.keepSetup ?? false;
      if (!keepSetup) return { ...initialMatchEngineState };
      if (!state.setup) return state;
      const intents: IntentLogEntry[] = [];
      const match = replayLogs(state.setup, intents);
      return { ...state, intents, match, finalStandingsSnapshot: null };
    }

    case 'NEXT_MATCH': {
      if (!state.setup || !state.match) return state;
      if (!state.match.isGameOver) return state;

      const snapshot = getSortedStandings(state.match.players);
      const nextPlayers = snapshot.map((p) => ({ id: p.id, name: p.name }));
      const setup = buildSetup({ startBall: state.setup.startBall, endBall: state.setup.endBall, players: nextPlayers });
      const intents: IntentLogEntry[] = [];
      const match = replayLogs(setup, intents);

      return { setup, intents, match, finalStandingsSnapshot: snapshot };
    }

    default:
      return state;
  }
}

