import React, { createContext, useContext, useMemo, useReducer } from 'react';
import type { IntentLogEntry, MatchSetup, MatchState, Outcome, Player, TurnLogEntry } from '@/engine/numericalRotation/types';
import { initialMatchEngineState, matchEngineReducer } from '@/engine/numericalRotation/reducer';

export type { IntentLogEntry, MatchSetup, MatchState, Outcome, Player, TurnLogEntry };

type GameContextType = {
  setup: MatchSetup | null;
  match: MatchState | null;
  intents: IntentLogEntry[];
  finalStandingsSnapshot: Player[] | null;

  startMatch: (startBall: number, endBall: number, playerNames: string[]) => void;

  point: (resolvedBall: number) => void;
  noPoint: (resolvedBall: number) => void;
  race: (resolvedBall: number) => void;
  next: () => void;

  undo: () => void;
  deleteLog: (id: string) => void;
  editLog: (id: string, patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>>) => void;

  resetMatch: (opts?: { keepSetup?: boolean }) => void;
  nextMatch: () => void;
};

const GameContext = createContext<GameContextType | null>(null);

function createPlayerId(name: string, index: number): string {
  // Stable enough for in-memory; deterministic replay uses rotation, not IDs.
  return `${name.trim().toLowerCase().replace(/\s+/g, '-')}-${index}-${Date.now().toString(36)}`;
}

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(matchEngineReducer, initialMatchEngineState);

  const api = useMemo<GameContextType>(() => {
    const add = (outcome: Outcome, resolvedBall?: number) => {
      dispatch({ type: 'ADD_LOG', payload: { outcome, resolvedBall } });
    };

    return {
      setup: state.setup,
      match: state.match,
      intents: state.intents,
      finalStandingsSnapshot: state.finalStandingsSnapshot,

      startMatch: (startBall, endBall, playerNames) => {
        const players = playerNames.map((name, index) => ({ id: createPlayerId(name, index), name }));
        dispatch({ type: 'START_MATCH', payload: { startBall, endBall, players } });
      },

      point: (resolvedBall) => add('POINT', resolvedBall),
      noPoint: (resolvedBall) => add('NO_POINT', resolvedBall),
      race: (resolvedBall) => add('RACE', resolvedBall),
      next: () => add('NEXT'),

      undo: () => dispatch({ type: 'UNDO' }),
      deleteLog: (id) => dispatch({ type: 'DELETE_LOG', payload: { id } }),
      editLog: (id, patch) => dispatch({ type: 'EDIT_LOG', payload: { id, patch } }),

      resetMatch: (opts) => dispatch({ type: 'RESET_MATCH', payload: opts }),
      nextMatch: () => dispatch({ type: 'NEXT_MATCH' }),
    };
  }, [state.finalStandingsSnapshot, state.intents, state.match, state.setup]);

  return <GameContext.Provider value={api}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextType {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
