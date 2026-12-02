import type { IntentLogEntry, MatchSetup, Player, TurnLogEntry } from '@/engine/numericalRotation/types';
import type { FinalStandingEntry, PlayerProfile, VictoryMethod } from '@/engine/history';

export const STORAGE_SCHEMA_VERSION = 1 as const;

export type BallRange = { start: number; end: number };

export type ActiveMatchDTO = {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  matchId: string;
  ballRange: BallRange;
  players: Player[];
  logs: TurnLogEntry[];
  currentPlayerIndex: number;
  isGameOver: boolean;
  winnerId: string | null;
  timestamp: number;
  replay: {
    setup: MatchSetup;
    intents: IntentLogEntry[];
  };
};

export type ArchiveMatchEntry = {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  matchId: string;
  timestamp: number;
  isCompleted: true;
  winnerId: string;
  victoryMethod: VictoryMethod;
  ballRange: BallRange;
  finalStandings: FinalStandingEntry[];
  logs: TurnLogEntry[];
  synced?: boolean;
};

export type AppMeta = {
  schemaVersion: typeof STORAGE_SCHEMA_VERSION;
  lastSyncedAt: number | null;
  /**
   * Legacy: no longer written. Uploads are tracked per match with
   * ArchiveMatchEntry.synced. Kept so stored and cloud data stay valid.
   */
  syncQueue: {
    matchId: string;
    enqueuedAt: number;
    type: 'UPLOAD_MATCH';
  }[];
  migration?: {
    legacyKvStoreMigratedAt?: number;
  };
  lastCorruptionAt?: number;
};

export type UserProfile = {
  userId: string;
  name: string;
  email: string;
  phone?: string;
  /** Supabase Storage path for the avatar (e.g. `${uid}/avatars/profile.jpg`). */
  avatarUri?: string;
  /**
   * Local offline cache of the avatar as a `data:<mime>;base64,...` URI.
   * Used to display the avatar when the device is offline or the signed URL
   * has not yet been generated.
   */
  avatarCacheUri?: string;
  createdAt: number;
  lastLoginAt: number;
  role?: string;
  username?: string;
};

export type PersistedState = {
  activeMatch: ActiveMatchDTO | null;
  matchArchive: ArchiveMatchEntry[];
  playerProfiles: PlayerProfile[];
  appMeta: AppMeta;
};

