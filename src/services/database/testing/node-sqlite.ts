/// <reference types="node" />
/**
 * Test-only: real SQLite (Node's built-in node:sqlite) behind the parts of
 * expo-sqlite's API the app uses. Never imported by app code.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { migrate } from '../migrations';

export function openTestDatabase() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...params: SQLInputValue[]) => raw.prepare(sql).run(...params),
    getFirstAsync: async (sql: string, ...params: SQLInputValue[]) => raw.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, ...params: SQLInputValue[]) => raw.prepare(sql).all(...params),
    getFirstSync: (sql: string, ...params: SQLInputValue[]) => raw.prepare(sql).get(...params) ?? null,
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { raw, db: db as unknown as SQLiteDatabase };
}

export async function openMigratedTestDatabase() {
  const test = openTestDatabase();
  await migrate(test.db);
  return test;
}
