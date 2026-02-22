import React, { createContext, useContext, useCallback, useState } from 'react';
import { useDatabase } from './DatabaseContext';

interface SupabaseSyncContextType {
  isSyncing: boolean;
  lastSyncTime: number | null;
  syncMatches: () => Promise<void>;
  uploadMatch: (matchId: number) => Promise<void>;
  downloadMatches: () => Promise<void>;
}

const SupabaseSyncContext = createContext<SupabaseSyncContextType | null>(null);

export const useSupabaseSync = () => {
  const context = useContext(SupabaseSyncContext);
  if (!context) {
    throw new Error('useSupabaseSync must be used within SupabaseSyncProvider');
  }
  return context;
};

export const SupabaseSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { db } = useDatabase();
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null);

  const uploadMatch = useCallback(
    async (matchId: number) => {
      if (!db) return;

      try {
        const match = await db.getFirstAsync<{
          id: number;
          start_ball: number;
          end_ball: number;
          created_at: number;
          completed_at: number;
          status: string;
        }>('SELECT * FROM matches WHERE id = ?', [matchId]);

        if (!match) return;

        const matchPlayers = await db.getAllAsync(
          'SELECT * FROM match_players WHERE match_id = ?',
          [matchId]
        );

        const gameActions = await db.getAllAsync(
          'SELECT * FROM game_actions WHERE match_id = ?',
          [matchId]
        );

        console.log('Match data ready for Supabase upload:', {
          match,
          players: matchPlayers.length,
          actions: gameActions.length,
        });
      } catch (error) {
        console.error('Error preparing match upload:', error);
      }
    },
    [db]
  );

  const downloadMatches = useCallback(async () => {
    if (!db) return;

    try {
      console.log('Supabase download would happen here');
    } catch (error) {
      console.error('Error downloading matches:', error);
    }
  }, [db]);

  const syncMatches = useCallback(async () => {
    if (isSyncing || !db) return;

    try {
      setIsSyncing(true);

      const completedMatches = await db.getAllAsync<{ id: number }>(
        'SELECT id FROM matches WHERE status = ?',
        ['completed']
      );

      for (const match of completedMatches) {
        await uploadMatch(match.id);
      }

      await downloadMatches();

      setLastSyncTime(Date.now());
      console.log('Sync completed successfully');
    } catch (error) {
      console.error('Sync error:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [db, isSyncing, uploadMatch, downloadMatches]);

  return (
    <SupabaseSyncContext.Provider
      value={{
        isSyncing,
        lastSyncTime,
        syncMatches,
        uploadMatch,
        downloadMatches,
      }}
    >
      {children}
    </SupabaseSyncContext.Provider>
  );
};
