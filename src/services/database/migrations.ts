import type { SQLiteDatabase } from 'expo-sqlite';

import { EVERYDAY_CATEGORIES, FIRST_CATEGORIES } from './default-categories';

/**
 * Schema changes, oldest first. Entry n moves the database from version n to
 * n + 1 (`PRAGMA user_version`). Never edit a migration that has shipped: add one.
 */
const MIGRATIONS: ((db: SQLiteDatabase) => Promise<void>)[] = [
  // 1: initial schema
  async (db) => {
    await db.execAsync(`
      CREATE TABLE categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        colour TEXT NOT NULL,
        is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE events (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('countdown', 'since')),
        category_id TEXT REFERENCES categories (id) ON DELETE SET NULL,
        event_date TEXT NOT NULL,
        icon TEXT,
        colour TEXT,
        cover_image_uri TEXT,
        recurrence_rule TEXT,
        reminder_settings TEXT,
        is_favourite INTEGER NOT NULL DEFAULT 0 CHECK (is_favourite IN (0, 1)),
        is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX events_by_archived_date ON events (is_archived, event_date);
      CREATE INDEX events_by_category ON events (category_id);

      CREATE TABLE activities (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        category_id TEXT REFERENCES categories (id) ON DELETE SET NULL,
        icon TEXT,
        colour TEXT,
        target_interval TEXT,
        reminder_settings TEXT,
        is_favourite INTEGER NOT NULL DEFAULT 0 CHECK (is_favourite IN (0, 1)),
        is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX activities_by_category ON activities (category_id);

      CREATE TABLE activity_occurrences (
        id TEXT PRIMARY KEY NOT NULL,
        activity_id TEXT NOT NULL REFERENCES activities (id) ON DELETE CASCADE,
        occurrence_date TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX occurrences_by_activity_date ON activity_occurrences (activity_id, occurrence_date);

      CREATE TABLE preferences (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);

    const now = new Date().toISOString();
    for (const [index, category] of FIRST_CATEGORIES.entries()) {
      await db.runAsync(
        `INSERT INTO categories (id, name, icon, colour, is_custom, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
        category.id,
        category.name,
        category.icon,
        category.colour,
        index,
        now,
        now,
      );
    }
  },

  // 2: Home & Bills, Pets and Health, before Other
  async (db) => {
    const now = new Date().toISOString();
    const other = await db.getFirstAsync<{ sort_order: number }>("SELECT sort_order FROM categories WHERE id = 'other'");
    const position = other?.sort_order ?? FIRST_CATEGORIES.length - 1;
    await db.runAsync('UPDATE categories SET sort_order = sort_order + ? WHERE sort_order >= ?', EVERYDAY_CATEGORIES.length, position);
    for (const [index, category] of EVERYDAY_CATEGORIES.entries()) {
      await db.runAsync(
        `INSERT INTO categories (id, name, icon, colour, is_custom, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
        category.id,
        category.name,
        category.icon,
        category.colour,
        position + index,
        now,
        now,
      );
      // Names are unique, so the user's own category of this name becomes the built-in one and its items move over.
      const own = 'SELECT id FROM categories WHERE is_custom = 1 AND TRIM(name) = ? COLLATE NOCASE';
      for (const table of ['events', 'activities']) {
        await db.runAsync(`UPDATE ${table} SET category_id = ? WHERE category_id IN (${own})`, category.id, category.name);
      }
      await db.runAsync('DELETE FROM categories WHERE is_custom = 1 AND TRIM(name) = ? COLLATE NOCASE', category.name);
    }
  },
];

export const LATEST_VERSION = MIGRATIONS.length;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > LATEST_VERSION) {
    throw new Error(`The database is version ${current}, but this app only knows up to ${LATEST_VERSION}.`);
  }
  for (let version = current; version < LATEST_VERSION; version += 1) {
    // Each step and its version bump commit together, so a failed step leaves the previous version intact.
    await db.withTransactionAsync(async () => {
      await MIGRATIONS[version](db);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
