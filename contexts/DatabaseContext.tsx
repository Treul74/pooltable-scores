import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SQLite from 'expo-sqlite';

interface DatabaseContextType {
  db: SQLite.SQLiteDatabase | null;
  isReady: boolean;
}

const DatabaseContext = createContext<DatabaseContextType>({
  db: null,
  isReady: false,
});

export const useDatabase = () => {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used within DatabaseProvider');
  }
  return context;
};

export const DatabaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<SQLite.SQLiteDatabase | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const initDatabase = async () => {
      try {
        const database = await SQLite.openDatabaseAsync('pool_tracker.db');

        await database.execAsync(`
          PRAGMA journal_mode = WAL;
          PRAGMA foreign_keys = ON;

          CREATE TABLE IF NOT EXISTS matches (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            start_ball INTEGER NOT NULL,
            end_ball INTEGER NOT NULL,
            created_at INTEGER NOT NULL,
            completed_at INTEGER,
            status TEXT NOT NULL DEFAULT 'active',
            CHECK (status IN ('active', 'completed'))
          );

          CREATE TABLE IF NOT EXISTS players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL COLLATE NOCASE,
            total_wins INTEGER NOT NULL DEFAULT 0,
            total_points INTEGER NOT NULL DEFAULT 0,
            games_played INTEGER NOT NULL DEFAULT 0
          );

          CREATE TABLE IF NOT EXISTS match_players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            match_id INTEGER NOT NULL,
            player_name TEXT NOT NULL,
            position INTEGER NOT NULL,
            score INTEGER NOT NULL DEFAULT 0,
            eliminated INTEGER NOT NULL DEFAULT 0,
            final_rank INTEGER,
            FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
          );

          CREATE TABLE IF NOT EXISTS game_actions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            match_id INTEGER NOT NULL,
            action_type TEXT NOT NULL,
            player_name TEXT NOT NULL,
            ball_number INTEGER,
            timestamp INTEGER NOT NULL,
            previous_state TEXT,
            CHECK (action_type IN ('POINT', 'RACE', 'NO_POINT', 'UNDO')),
            FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
          );

          CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);
          CREATE INDEX IF NOT EXISTS idx_match_players_match_id ON match_players(match_id);
          CREATE INDEX IF NOT EXISTS idx_game_actions_match_id ON game_actions(match_id);
          CREATE INDEX IF NOT EXISTS idx_game_actions_timestamp ON game_actions(timestamp);
        `);

        setDb(database);
        setIsReady(true);
        console.log('Database initialized successfully');
      } catch (error) {
        console.error('Database initialization error:', error);
      }
    };

    initDatabase();
  }, []);

  return (
    <DatabaseContext.Provider value={{ db, isReady }}>
      {children}
    </DatabaseContext.Provider>
  );
};
