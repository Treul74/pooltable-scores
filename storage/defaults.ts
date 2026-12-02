import type { AppMeta } from './types';
import { STORAGE_SCHEMA_VERSION } from './types';

export const DEFAULT_APP_META: AppMeta = {
  schemaVersion: STORAGE_SCHEMA_VERSION,
  lastSyncedAt: null,
  syncQueue: [],
};

