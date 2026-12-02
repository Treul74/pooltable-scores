import type { ActiveMatchDTO, AppMeta, ArchiveMatchEntry, UserProfile } from './types';
import { STORAGE_SCHEMA_VERSION } from './types';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function isNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isString(v: unknown): v is string {
  return typeof v === 'string';
}

function isBoolean(v: unknown): v is boolean {
  return typeof v === 'boolean';
}

export function isActiveMatchDTO(v: unknown): v is ActiveMatchDTO {
  if (!isRecord(v)) return false;
  if (v.schemaVersion !== STORAGE_SCHEMA_VERSION) return false;
  if (!isString(v.matchId)) return false;
  if (!isRecord(v.ballRange)) return false;
  if (!isNumber(v.ballRange.start) || !isNumber(v.ballRange.end)) return false;
  if (!Array.isArray(v.players)) return false;
  if (!Array.isArray(v.logs)) return false;
  if (!isNumber(v.currentPlayerIndex)) return false;
  if (!isBoolean(v.isGameOver)) return false;
  if (!(v.winnerId === null || isString(v.winnerId))) return false;
  if (!isNumber(v.timestamp)) return false;
  if (!isRecord(v.replay)) return false;
  if (!isRecord(v.replay.setup)) return false;
  if (!Array.isArray(v.replay.intents)) return false;
  return true;
}

export function isArchiveMatchEntry(v: unknown): v is ArchiveMatchEntry {
  if (!isRecord(v)) return false;
  if (v.schemaVersion !== STORAGE_SCHEMA_VERSION) return false;
  if (!isString(v.matchId)) return false;
  if (!isNumber(v.timestamp)) return false;
  if (v.isCompleted !== true) return false;
  if (!isString(v.winnerId)) return false;
  if (!isString(v.victoryMethod)) return false;
  if (!isRecord(v.ballRange)) return false;
  if (!isNumber(v.ballRange.start) || !isNumber(v.ballRange.end)) return false;
  if (!Array.isArray(v.finalStandings)) return false;
  if (!Array.isArray(v.logs)) return false;
  if (!(v.synced === undefined || isBoolean(v.synced))) return false;
  return true;
}

export function isAppMeta(v: unknown): v is AppMeta {
  if (!isRecord(v)) return false;
  if (v.schemaVersion !== STORAGE_SCHEMA_VERSION) return false;
  if (!(v.lastSyncedAt === null || isNumber(v.lastSyncedAt))) return false;
  if (!Array.isArray(v.syncQueue)) return false;
  return true;
}

export function isUserProfile(v: unknown): v is UserProfile {
  if (!isRecord(v)) return false;
  if (!isString(v.userId)) return false;
  if (!isString(v.name)) return false;
  if (!isString(v.email)) return false;
  if (!(v.phone === undefined || v.phone === null || isString(v.phone))) return false;
  if (!(v.avatarUri === undefined || v.avatarUri === null || isString(v.avatarUri))) return false;
  if (!(v.avatarCacheUri === undefined || v.avatarCacheUri === null || isString(v.avatarCacheUri))) return false;
  if (!isNumber(v.createdAt)) return false;
  if (!isNumber(v.lastLoginAt)) return false;
  if (!(v.role === undefined || v.role === null || isString(v.role))) return false;
  if (!(v.username === undefined || v.username === null || isString(v.username))) return false;
  return true;
}

