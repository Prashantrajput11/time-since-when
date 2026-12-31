import type { SQLiteDatabase } from 'expo-sqlite';

import type { Timestamp } from '@/domain/models';

import { parseJson } from './parse';

/*
 * Whether this installation ran Days Tracker before the free limit, which
 * keeps it free of the limit for good. Decided once, by the first launch of a
 * build with the limit on: a database already there means the app ran before.
 * Kept in the preferences table under a key `isPreference` doesn't know, so
 * it's never part of a backup; the backup carries its own flag instead.
 */

const KEY = 'installKind';

export interface InstallKind {
  legacyUnlimited: boolean;
  /** `existingData`: a database was already there. `newInstall`: it wasn't. `backup`: a backup from such an installation was restored. */
  decidedBy: 'existingData' | 'newInstall' | 'backup';
  decidedAt: Timestamp;
}

/** The database's schema version (`PRAGMA user_version`): 0 before the first migration. */
export async function schemaVersionOf(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Decides once, given the schema version from before this launch's migrations.
 * Later calls change nothing, so it's safe on every launch.
 */
export async function decideInstallKind(db: SQLiteDatabase, schemaVersionAtLaunch: number, now: Date = new Date()): Promise<void> {
  const legacy = schemaVersionAtLaunch > 0;
  const kind: InstallKind = { legacyUnlimited: legacy, decidedBy: legacy ? 'existingData' : 'newInstall', decidedAt: now.toISOString() };
  await db.runAsync('INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING', KEY, JSON.stringify(kind));
}

/** Null until a build with the limit on has run. */
export function getInstallKindSync(db: SQLiteDatabase): InstallKind | null {
  const stored = parseJson(db.getFirstSync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', KEY)?.value ?? null) as Partial<
    Record<keyof InstallKind, unknown>
  > | null;
  if (!stored || typeof stored.legacyUnlimited !== 'boolean') return null;
  const decidedBy = stored.decidedBy === 'existingData' || stored.decidedBy === 'newInstall' || stored.decidedBy === 'backup' ? stored.decidedBy : 'existingData';
  return { legacyUnlimited: stored.legacyUnlimited, decidedBy, decidedAt: typeof stored.decidedAt === 'string' ? stored.decidedAt : '' };
}

/** A restored backup came from an installation free of the limit. Only ever turns it on. */
export async function grantLegacyUnlimited(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  if (getInstallKindSync(db)?.legacyUnlimited) return;
  const kind: InstallKind = { legacyUnlimited: true, decidedBy: 'backup', decidedAt: now.toISOString() };
  await db.runAsync(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    KEY,
    JSON.stringify(kind),
  );
}
