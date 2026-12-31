import type { SQLiteDatabase } from 'expo-sqlite';

import { parseJson } from './parse';

/*
 * What the store last said about Pro, remembered so the app knows at once on
 * the next launch, offline too. Under a key `isPreference` doesn't know, so
 * it's never in a backup: a backup can't bring Pro.
 */

const KEY = 'proAccess';

/** Parsed by the caller (`parseAccess`), which treats anything odd as unknown. */
export function getProAccessSync(db: SQLiteDatabase): unknown {
  return parseJson(db.getFirstSync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', KEY)?.value ?? null);
}

export async function saveProAccess(db: SQLiteDatabase, access: object): Promise<void> {
  await db.runAsync(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    KEY,
    JSON.stringify(access),
  );
}
