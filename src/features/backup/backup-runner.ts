import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';

import { getBackupAccountSync, saveBackupAccount, type BackupAccount } from '@/services/database';
import { createDrive, DriveError, forgetGoogleToken, getGoogleToken, signInWithGoogle, type Drive } from '@/services/google';

import { BackupFileError } from './backup-file';
import type { MergePlan } from './backup-merge';
import { getBackupPhone } from './backup-phone';
import { backUp, deleteBackups, isBackedUp } from './drive-backup';

/*
 * Signing in, backing up, signing out and deleting the backup. They all wait
 * for each other, so a backup that's still running can't undo a sign-out.
 */

export interface BackupStatus {
  running: boolean;
  /** Why the last backup failed, for the user; null if it didn't. */
  error: string | null;
}

let status: BackupStatus = { running: false, error: null };
const listeners = new Set<() => void>();

function setStatus(change: Partial<BackupStatus>) {
  status = { ...status, ...change };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getBackupStatus = () => status;
export const useBackupStatus = () => useSyncExternalStore(subscribe, getBackupStatus, getBackupStatus);

let queue: Promise<unknown> = Promise.resolve();

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work);
  queue = next.catch(() => {});
  return next;
}

async function whileRunning<T>(work: () => Promise<T>): Promise<T> {
  setStatus({ running: true });
  try {
    return await work();
  } finally {
    setStatus({ running: false });
  }
}

/** Google won't give access until the user signs in again. */
class SignInNeededError extends Error {}

/** What went wrong, in words for the user. */
export function describeFailure(error: unknown): string {
  if (error instanceof BackupFileError) return error.message;
  if (error instanceof SignInNeededError) return 'Google needs you to sign in again.';
  const code = (error as { code?: unknown } | null)?.code;
  if ((error instanceof DriveError && error.kind === 'offline') || code === 'ERR_GOOGLE_OFFLINE') {
    return 'Google Drive couldn’t be reached. Check your internet connection.';
  }
  if (error instanceof DriveError && error.kind === 'full') return 'Your Google storage is full. Free up some space.';
  if (code === 'ERR_GOOGLE_PERMISSION') return 'Days Tracker can’t save your days without the permission Google asks about.';
  if (code === 'ERR_GOOGLE_SIGN_IN' || error instanceof DriveError) return 'Google didn’t let Days Tracker in.';
  return 'Something went wrong.';
}

/** Runs `work` with access to Drive, once more with a new token if Google refuses the first. */
async function withDrive<T>(email: string, work: (drive: Drive) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    const token = await getGoogleToken(email);
    if (!token) throw new SignInNeededError();
    try {
      return await work(createDrive(token));
    } catch (error) {
      if (!(error instanceof DriveError) || error.kind !== 'unauthorised') throw error;
      await forgetGoogleToken(token);
      if (attempt === 2) throw new SignInNeededError();
    }
  }
}

async function backUpWith(db: SQLiteDatabase, drive: Drive, account: BackupAccount): Promise<MergePlan[]> {
  const result = await backUp({ db, drive, phone: getBackupPhone() }, account, new Date());
  await saveBackupAccount(db, result.account);
  setStatus({ error: null });
  return result.restored;
}

async function recordFailure(db: SQLiteDatabase, error: unknown): Promise<void> {
  const account = getBackupAccountSync(db);
  if (error instanceof SignInNeededError) {
    setStatus({ error: null });
    if (account && !account.needsSignIn) await saveBackupAccount(db, { ...account, needsSignIn: true });
    return;
  }
  console.warn('Could not back up', error);
  setStatus({ error: describeFailure(error) });
  if (account && !account.failingSince) await saveBackupAccount(db, { ...account, failingSince: new Date().toISOString() });
}

/**
 * Backs up if someone is signed in and something changed since the last time;
 * `force` backs up even if nothing did. A failure is kept in the status.
 */
export function runBackup(db: SQLiteDatabase, { force = false } = {}): Promise<void> {
  return inTurn(async () => {
    const account = getBackupAccountSync(db);
    if (!account) return;
    try {
      const troubled = account.needsSignIn || account.failingSince !== null;
      if (!force && !troubled && (await isBackedUp(db, getBackupPhone(), account))) return;
      await whileRunning(() => withDrive(account.email, (drive) => backUpWith(db, drive, account)));
    } catch (error) {
      await recordFailure(db, error);
    }
  });
}

export type SignInResult =
  /** The user closed Google's window. */
  | { kind: 'cancelled' }
  | { kind: 'done'; restored: MergePlan[] }
  /** Signed in, but the first backup failed; it's tried again by itself. */
  | { kind: 'backupFailed'; reason: string };

/** Asks for a Google account, brings back what it has saved, and backs up this phone. Throws if signing in fails. */
export async function signIn(db: SQLiteDatabase): Promise<SignInResult> {
  const token = await signInWithGoogle();
  if (!token) return { kind: 'cancelled' };
  return inTurn(() =>
    whileRunning(async (): Promise<SignInResult> => {
      const drive = createDrive(token);
      try {
        const { email, name } = await drive.getUser();
        const before = getBackupAccountSync(db);
        const account: BackupAccount =
          before?.email === email
            ? { ...before, name, needsSignIn: false }
            : { email, name, joinedBy: null, lastBackupAt: null, fingerprint: null, needsSignIn: false, failingSince: null };
        await saveBackupAccount(db, account);
        return { kind: 'done', restored: await backUpWith(db, drive, account) };
      } catch (error) {
        if (error instanceof DriveError && error.kind === 'unauthorised') await forgetGoogleToken(token);
        if (!getBackupAccountSync(db)) throw error;
        await recordFailure(db, error);
        return { kind: 'backupFailed', reason: describeFailure(error) };
      }
    }),
  );
}

/** Stops backing up. The days stay on the phone, and the backup in Drive. */
export function signOut(db: SQLiteDatabase): Promise<void> {
  return inTurn(async () => {
    await saveBackupAccount(db, null);
    setStatus({ error: null });
  });
}

/** Deletes everything in Drive and signs out, so it isn't made again. The days stay on the phone. */
export function deleteBackup(db: SQLiteDatabase): Promise<void> {
  return inTurn(() =>
    whileRunning(async () => {
      const account = getBackupAccountSync(db);
      if (!account) return;
      await withDrive(account.email, deleteBackups);
      await saveBackupAccount(db, null);
      setStatus({ error: null });
    }),
  );
}
