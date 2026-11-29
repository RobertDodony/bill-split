import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * An in-memory SQLite database (Node's built-in `node:sqlite`) behind the subset of the
 * `expo-sqlite` API the app uses, so queries and migrations run against a real SQLite engine.
 */
export const createTestDatabase = (): SQLiteDatabase => {
  const sqlite = new DatabaseSync(':memory:');

  const db = {
    execAsync: async (source: string) => {
      sqlite.exec(source);
    },
    getFirstAsync: async (source: string, ...params: SQLInputValue[]) => {
      return sqlite.prepare(source).get(...params) ?? null;
    },
    getAllAsync: async (source: string, ...params: SQLInputValue[]) => {
      return sqlite.prepare(source).all(...params);
    },
    runAsync: async (source: string, ...params: SQLInputValue[]) => {
      const result = sqlite.prepare(source).run(...params);
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
    withTransactionAsync: async (task: () => Promise<void>) => {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
    closeAsync: async () => {
      sqlite.close();
    },
  };

  return db as unknown as SQLiteDatabase;
};
