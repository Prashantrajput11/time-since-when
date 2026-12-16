/**
 * Runs the real migrations against real SQLite (Node's built-in node:sqlite).
 *
 * @jest-environment node
 */
import type { DatabaseSync } from 'node:sqlite';

import { DEFAULT_CATEGORIES, FIRST_CATEGORIES } from '../default-categories';
import { LATEST_VERSION, migrate } from '../migrations';
import { getPreferenceSync, setPreference } from '../preferences';
import { openMigratedTestDatabase, openTestDatabase } from '../testing/node-sqlite';

const userVersion = (raw: DatabaseSync) => (raw.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
const now = '2026-12-11T09:00:00.000Z';

describe('migrate', () => {
  it('creates the schema and the default categories', async () => {
    const { raw, db } = openTestDatabase();
    await migrate(db);

    expect(userVersion(raw)).toBe(LATEST_VERSION);
    const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((r) => r.name);
    expect(tables).toEqual(['activities', 'activity_occurrences', 'categories', 'events', 'preferences']);
    const categories = raw.prepare('SELECT id, is_custom FROM categories ORDER BY sort_order').all();
    expect(categories.map((c) => c.id)).toEqual(DEFAULT_CATEGORIES.map((c) => c.id));
    expect(categories.every((c) => c.is_custom === 0)).toBe(true);
  });

  it('does nothing on a database that is up to date', async () => {
    const { raw, db } = openTestDatabase();
    await migrate(db);
    await migrate(db);
    expect((raw.prepare('SELECT COUNT(*) AS n FROM categories').get() as { n: number }).n).toBe(DEFAULT_CATEGORIES.length);
  });

  describe('from version 1', () => {
    /** A phone that has used version 1: its categories, plus the user's own. */
    async function openVersion1(own: { id: string; name: string }[]) {
      const test = openTestDatabase();
      await migrate(test.db);
      test.raw.exec("DELETE FROM categories WHERE id IN ('home-bills', 'pets', 'health')");
      const insert = test.raw.prepare(
        `INSERT OR REPLACE INTO categories (id, name, icon, colour, is_custom, sort_order, created_at, updated_at)
         VALUES (?, ?, 'star', 'sky', ?, ?, '${now}', '${now}')`,
      );
      FIRST_CATEGORIES.forEach(({ id, name }, i) => insert.run(id, name, 0, i));
      own.forEach(({ id, name }, i) => insert.run(id, name, 1, FIRST_CATEGORIES.length + i));
      test.raw.exec('PRAGMA user_version = 1');
      return test;
    }
    const ids = (raw: DatabaseSync) => raw.prepare('SELECT id FROM categories ORDER BY sort_order').all().map((c) => c.id);

    it('adds the new categories before Other and keeps the user’s own last', async () => {
      const { raw, db } = await openVersion1([{ id: 'plants', name: 'Plants' }]);
      await migrate(db);
      expect(userVersion(raw)).toBe(LATEST_VERSION);
      expect(ids(raw)).toEqual([...DEFAULT_CATEGORIES.map((c) => c.id), 'plants']);
    });

    it('moves the items of the user’s own category with the same name', async () => {
      const { raw, db } = await openVersion1([{ id: 'mine', name: ' pets' }]);
      raw.exec(`INSERT INTO events (id, title, type, category_id, event_date, created_at, updated_at)
                VALUES ('e', 'Bruno', 'since', 'mine', '2024-01-01', '${now}', '${now}')`);
      raw.exec(`INSERT INTO activities (id, title, category_id, created_at, updated_at) VALUES ('a', 'Vet', 'mine', '${now}', '${now}')`);
      await migrate(db);
      expect(raw.prepare("SELECT category_id FROM events WHERE id = 'e'").get()?.category_id).toBe('pets');
      expect(raw.prepare("SELECT category_id FROM activities WHERE id = 'a'").get()?.category_id).toBe('pets');
      expect(ids(raw)).toEqual(DEFAULT_CATEGORIES.map((c) => c.id));
    });
  });

  it('refuses a database from a newer app version', async () => {
    const { raw, db } = openTestDatabase();
    raw.exec(`PRAGMA user_version = ${LATEST_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow('only knows up to');
  });
});

describe('schema rules', () => {
  it('accepts only the two event types', async () => {
    const { raw } = await openMigratedTestDatabase();
    const insert = raw.prepare(
      `INSERT INTO events (id, title, type, event_date, created_at, updated_at) VALUES (?, 'Trip', ?, '2027-01-01', ?, ?)`,
    );
    expect(() => insert.run('a', 'countdown', now, now)).not.toThrow();
    expect(() => insert.run('b', 'birthday', now, now)).toThrow(/CHECK/);
  });

  it('keeps events when their category is deleted', async () => {
    const { raw } = await openMigratedTestDatabase();
    raw.exec(`INSERT INTO events (id, title, type, category_id, event_date, created_at, updated_at)
              VALUES ('e', 'Trip', 'countdown', 'travel', '2027-01-01', '${now}', '${now}')`);
    raw.exec("DELETE FROM categories WHERE id = 'travel'");
    expect(raw.prepare("SELECT category_id FROM events WHERE id = 'e'").get()).toEqual(
      expect.objectContaining({ category_id: null }),
    );
  });

  it('deletes logs with their activity, and allows several logs a day', async () => {
    const { raw } = await openMigratedTestDatabase();
    raw.exec(`INSERT INTO activities (id, title, created_at, updated_at) VALUES ('a', 'Haircut', '${now}', '${now}')`);
    const log = raw.prepare(
      `INSERT INTO activity_occurrences (id, activity_id, occurrence_date, created_at, updated_at) VALUES (?, 'a', '2026-12-01', ?, ?)`,
    );
    log.run('o1', now, now);
    log.run('o2', now, now);
    raw.exec("DELETE FROM activities WHERE id = 'a'");
    expect((raw.prepare('SELECT COUNT(*) AS n FROM activity_occurrences').get() as { n: number }).n).toBe(0);
  });

  it('rejects a log for an activity that does not exist', async () => {
    const { raw } = await openMigratedTestDatabase();
    expect(() =>
      raw.exec(`INSERT INTO activity_occurrences (id, activity_id, occurrence_date, created_at, updated_at)
                VALUES ('o', 'missing', '2026-12-01', '${now}', '${now}')`),
    ).toThrow(/FOREIGN KEY/);
  });
});

describe('preferences', () => {
  it('defaults, saves and ignores unknown stored values', async () => {
    const { raw, db } = await openMigratedTestDatabase();

    expect(getPreferenceSync(db, 'appearance')).toBe('system');
    expect(getPreferenceSync(db, 'accent')).toBe('terracotta');
    await setPreference(db, 'appearance', 'dark');
    await setPreference(db, 'accent', 'sage');
    expect(getPreferenceSync(db, 'appearance')).toBe('dark');
    expect(getPreferenceSync(db, 'accent')).toBe('sage');

    raw.exec("UPDATE preferences SET value = 'sepia' WHERE key = 'appearance'");
    raw.exec("UPDATE preferences SET value = 'neon' WHERE key = 'accent'");
    expect(getPreferenceSync(db, 'appearance')).toBe('system');
    expect(getPreferenceSync(db, 'accent')).toBe('terracotta');
  });
});
