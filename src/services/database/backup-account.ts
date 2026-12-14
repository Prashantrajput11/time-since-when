import type { SQLiteDatabase } from 'expo-sqlite';

import { isCivilDate, type CivilDate } from '@/domain/calculations';
import type { Timestamp } from '@/domain/models';

import { parseJson } from './parse';

/*
 * What this phone remembers about the Google backup. Kept in the preferences
 * table under keys `isPreference` doesn't know, so it's never part of a backup.
 */

const ACCOUNT_KEY = 'backupAccount';
const SNOOZE_KEY = 'backupReminderSnoozedOn';

export interface BackupAccount {
  email: string;
  name: string | null;
  /** The installation that has brought in what Drive already had. Until it's this one, nothing in Drive may be replaced. */
  joinedBy: string | null;
  lastBackupAt: Timestamp | null;
  /** A hash of what was last backed up, to skip backing up the same again. */
  fingerprint: string | null;
  /** Google wants the user to sign in again; backups are paused until then. */
  needsSignIn: boolean;
  /** When backups started failing; null while they work. */
  failingSince: Timestamp | null;
}

const read = (db: SQLiteDatabase, key: string) =>
  db.getFirstSync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', key)?.value ?? null;

const write = (db: SQLiteDatabase, key: string, value: string) =>
  db.runAsync('INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);

const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

/** Null when nobody is signed in. */
export function getBackupAccountSync(db: SQLiteDatabase): BackupAccount | null {
  const stored = parseJson(read(db, ACCOUNT_KEY)) as Partial<Record<keyof BackupAccount, unknown>> | null;
  const email = text(stored?.email);
  if (!stored || !email) return null;
  return {
    email,
    name: text(stored.name),
    joinedBy: text(stored.joinedBy),
    lastBackupAt: text(stored.lastBackupAt),
    fingerprint: text(stored.fingerprint),
    needsSignIn: stored.needsSignIn === true,
    failingSince: text(stored.failingSince),
  };
}

/** Null signs out. */
export async function saveBackupAccount(db: SQLiteDatabase, account: BackupAccount | null): Promise<void> {
  if (account) await write(db, ACCOUNT_KEY, JSON.stringify(account));
  else await db.runAsync('DELETE FROM preferences WHERE key = ?', ACCOUNT_KEY);
}

export function getBackupReminderSnoozeSync(db: SQLiteDatabase): CivilDate | null {
  const value = read(db, SNOOZE_KEY);
  return isCivilDate(value) ? value : null;
}

export async function snoozeBackupReminder(db: SQLiteDatabase, on: CivilDate): Promise<void> {
  await write(db, SNOOZE_KEY, on);
}
