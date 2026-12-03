import { initialMatchEngineState, matchEngineReducer } from '@/engine/numericalRotation/reducer';
import type { IntentLogEntry, MatchSetup, MatchState, Outcome, Player, TurnLogEntry } from '@/engine/numericalRotation/types';
import type { MatchPlayer } from '@/engine/players';
import type { ActiveMatchDTO } from '@/storage/types';
import { STORAGE_SCHEMA_VERSION } from '@/storage/types';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';

export type { IntentLogEntry, MatchSetup, MatchState, Outcome, Player, TurnLogEntry };

type GameContextType = {
  setup: MatchSetup | null;
  matchId: string | null;
  match: MatchState | null;
  intents: IntentLogEntry[];
  finalStandingsSnapshot: Player[] | null;
  /** True once the result of a finished game has been confirmed (and archived). */
  isConcluded: boolean;

  /** Start a game. Players come from the saved player list (AppData.registerLineup). */
  startMatch: (startBall: number, endBall: number, players: MatchPlayer[]) => void;
  hydrateMatch: (dto: ActiveMatchDTO) => void;

  point: (resolvedBall: number) => void;
  noPoint: (resolvedBall: number) => void;
  race: (resolvedBall: number) => void;
  manualRace: (playerIndex: number, resolvedBall: number) => void;
  forcePlayer: (index: number) => void;

  undo: () => void;
  deleteLog: (id: string) => void;
  editLog: (id: string, patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>>) => void;

  resetMatch: (opts?: { keepSetup?: boolean }) => void;
  /** Close the live game without deleting its saved copy (used on log out). */
  closeMatchKeepSaved: () => void;
  nextMatch: () => void;
  /** Confirm the result of a finished game; it is then archived to History. */
  concludeMatch: () => void;
  /** Re-open a confirmed game so its entries can be corrected. */
  reopenMatch: () => void;

  onPersist: (cb: (dto: ActiveMatchDTO | null) => void) => () => void;
};

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(matchEngineReducer, initialMatchEngineState);

  // Listeners called (debounced) after every replay-driven state change.
  const persistListenersRef = useRef<Set<(dto: ActiveMatchDTO | null) => void>>(new Set());

  const onPersist = useCallback((cb: (dto: ActiveMatchDTO | null) => void) => {
    persistListenersRef.current.add(cb);
    return () => { persistListenersRef.current.delete(cb); };
  }, []);

  const notifyPersist = useCallback((dto: ActiveMatchDTO | null) => {
    for (const cb of persistListenersRef.current) cb(dto);
  }, []);

  const startMatch = useCallback((startBall: number, endBall: number, players: MatchPlayer[]) => {
    dispatch({ type: 'START_MATCH', payload: { startBall, endBall, players } });
  }, []);

  const hydrateMatch = useCallback((dto: ActiveMatchDTO) => {
    dispatch({
      type: 'HYDRATE_MATCH',
      payload: {
        matchId: dto.matchId,
        startedAt: dto.timestamp,
        setup: dto.replay.setup,
        intents: dto.replay.intents,
      },
    });
  }, []);

  const point = useCallback((resolvedBall: number) => {
    dispatch({ type: 'ADD_LOG', payload: { outcome: 'POINT', resolvedBall } });
  }, []);

  const noPoint = useCallback((resolvedBall: number) => {
    dispatch({ type: 'ADD_LOG', payload: { outcome: 'NO_POINT', resolvedBall } });
  }, []);

  const race = useCallback((resolvedBall: number) => {
    dispatch({ type: 'ADD_LOG', payload: { outcome: 'RACE', resolvedBall } });
  }, []);

  const manualRace = useCallback((playerIndex: number, resolvedBall: number) => {
    dispatch({ type: 'ADD_MANUAL_RACE', payload: { playerIndex, resolvedBall } });
  }, []);

  const forcePlayer = useCallback((index: number) => {
    dispatch({ type: 'FORCE_PLAYER', payload: { index } });
  }, []);

  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);

  const deleteLog = useCallback((id: string) => {
    dispatch({ type: 'DELETE_LOG', payload: { id } });
  }, []);

  const editLog = useCallback((id: string, patch: Partial<Pick<IntentLogEntry, 'outcome' | 'resolvedBall' | 'value'>>) => {
    dispatch({ type: 'EDIT_LOG', payload: { id, patch } });
  }, []);

  const resetMatch = useCallback((opts?: { keepSetup?: boolean }) => {
    dispatch({ type: 'RESET_MATCH', payload: opts });
  }, []);

  /** Set before a reset whose empty state must not overwrite the saved game. */
  const skipNextPersistRef = useRef(false);
  const closeMatchKeepSaved = useCallback(() => {
    skipNextPersistRef.current = true;
    dispatch({ type: 'RESET_MATCH', payload: { keepSetup: false } });
  }, []);

  const nextMatch = useCallback(() => dispatch({ type: 'NEXT_MATCH' }), []);
  const concludeMatch = useCallback(() => dispatch({ type: 'CONCLUDE_MATCH' }), []);
  const reopenMatch = useCallback(() => dispatch({ type: 'REOPEN_MATCH' }), []);

  const value = useMemo<GameContextType>(() => ({
    setup: state.setup,
    matchId: state.matchId,
    match: state.match,
    intents: state.intents,
    finalStandingsSnapshot: state.finalStandingsSnapshot,
    isConcluded: state.isConcluded,
    startMatch,
    hydrateMatch,
    point,
    noPoint,
    race,
    manualRace,
    forcePlayer,
    undo,
    deleteLog,
    editLog,
    resetMatch,
    closeMatchKeepSaved,
    nextMatch,
    concludeMatch,
    reopenMatch,
    onPersist,
  }), [
    state.setup,
    state.matchId,
    state.match,
    state.intents,
    state.finalStandingsSnapshot,
    state.isConcluded,
    startMatch,
    hydrateMatch,
    point,
    noPoint,
    race,
    manualRace,
    forcePlayer,
    undo,
    deleteLog,
    editLog,
    resetMatch,
    closeMatchKeepSaved,
    nextMatch,
    concludeMatch,
    reopenMatch,
    onPersist,
  ]);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const { setup, match, intents, matchId, startedAt } = state;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false; // closed on log out: keep the saved game
      return;
    }

    if (!setup || !match || !matchId) {
      debounceRef.current = setTimeout(() => notifyPersist(null), 200);
      return;
    }

    // A finished game stays saved (and resumable) until its result is confirmed.
    if (state.isConcluded) {
      debounceRef.current = setTimeout(() => notifyPersist(null), 200);
      return;
    }

    const dto: ActiveMatchDTO = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      matchId,
      ballRange: { start: setup.startBall, end: setup.endBall },
      players: match.players,
      logs: match.logs,
      currentPlayerIndex: match.currentPlayerIndex,
      isGameOver: match.isGameOver,
      winnerId: match.winnerId,
      timestamp: startedAt ?? Date.now(),
      replay: { setup, intents },
    };

    debounceRef.current = setTimeout(() => notifyPersist(dto), 200);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [state, notifyPersist]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextType {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
}
