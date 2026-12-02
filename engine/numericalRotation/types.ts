export type Outcome = 'POINT' | 'NO_POINT' | 'RACE' | 'NEXT';

export type Player = {
  id: string;
  name: string;
  originalIndex: number;
  score: number;
  racesCommitted: number;
  isEliminated: boolean;
};

export type TurnLogEntry = {
  id: string;
  timestamp: number;
  playerId: string;
  playerName: string;
  targetBall: number;
  resolvedBall: number;
  outcome: Outcome;
  value: number;
  wasEdited: boolean;
  manualOverride?: boolean;
};

export type MatchState = {
  players: Player[];
  remainingBalls: number[];
  activeBall: number | null;
  currentPlayerIndex: number;
  logs: TurnLogEntry[];
  isGameOver: boolean;
  winnerId: string | null;
};

export type MatchSetupPlayer = {
  id: string;
  name: string;
  originalIndex: number;
};

export type MatchSetup = {
  startBall: number;
  endBall: number;
  players: MatchSetupPlayer[];
};

/**
 * Player-agnostic log stored as the reducer source of truth.
 * The replay engine deterministically assigns playerId/playerName from rotation.
 * playerIndexOverride, when set, bypasses normal rotation and pins the actor
 * for this turn. Used by manual player selection mode.
 */
export type IntentLogEntry = {
  id: string;
  timestamp: number;
  targetBall: number;
  resolvedBall: number;
  outcome: Outcome;
  value: number;
  wasEdited: boolean;
  playerIndexOverride?: number;
  manualOverride?: boolean;
};

export type StandingsEntry = Pick<Player, 'id' | 'name' | 'originalIndex' | 'score' | 'racesCommitted' | 'isEliminated'>;

