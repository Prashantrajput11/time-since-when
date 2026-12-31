import type { SQLiteDatabase } from 'expo-sqlite';

import { applyMerge, getInstallKindSync, grantLegacyUnlimited, listCategories, readBackupData, type BackupAccount } from '@/services/database';
import type { Drive, DriveFile } from '@/services/google';

import { BackupFileError, coverNameOf, encodeBackup, readBackup } from './backup-file';
import { hasAnythingToBackUp, isEmptyMerge, planMerge, type MergePlan } from './backup-merge';

/*
 * What's in Drive: `data-<installation>.json`, one per installation, and
 * `cover-<photo name>`, shared by all of them. Each phone writes only its own
 * data file, so two phones can't overwrite each other.
 */

const DATA_PREFIX = 'data-';
const COVER_PREFIX = 'cover-';
const isData = ({ name }: DriveFile) => name.startsWith(DATA_PREFIX);
const isCover = ({ name }: DriveFile) => name.startsWith(COVER_PREFIX);

/** This phone's side: its photos and who it is. */
export interface BackupPhone {
  installId: string;
  appVersion: string;
  hash(text: string): Promise<string>;
  coverUri(name: string): string;
  hasCover(name: string): boolean;
  deleteCover(uri: string): void;
}

type BackupDrive = Omit<Drive, 'getUser'>;

interface Context {
  db: SQLiteDatabase;
  drive: BackupDrive;
  phone: BackupPhone;
}

/** True when there's nothing to do, without asking Google. */
export async function isBackedUp(db: SQLiteDatabase, phone: BackupPhone, account: BackupAccount): Promise<boolean> {
  if (account.joinedBy !== phone.installId) return false;
  const data = await readBackupData(db);
  return !hasAnythingToBackUp(data) || (await phone.hash(JSON.stringify(data))) === account.fingerprint;
}

/**
 * Backs up everything on this phone. The first time on an installation it
 * first brings in what Drive already has, so an empty new phone can never
 * replace a good backup. Returns the account as it should now be saved.
 */
export async function backUp(context: Context, account: BackupAccount, now: Date): Promise<{ account: BackupAccount; restored: MergePlan[] }> {
  const { db, phone } = context;
  const joining = account.joinedBy !== phone.installId;
  const { plans, read } = joining ? await restore(context) : { plans: [], read: [] };

  const data = await readBackupData(db);
  const done: BackupAccount = { ...account, joinedBy: phone.installId, needsSignIn: false, failingSince: null };
  // Never replace a backup with nothing: deleting everything is more likely a mistake than a wish.
  if (!hasAnythingToBackUp(data)) return { account: done, restored: plans };

  // Taken before the upload, so a change made during it leads to another backup.
  const fingerprint = await phone.hash(JSON.stringify(data));
  const files = await context.drive.list();
  const inDrive = new Set(files.filter(isCover).map(({ name }) => name.slice(COVER_PREFIX.length)));
  const used = new Set(data.events.map((event) => coverNameOf(event.coverImageUri)).filter((name) => name !== null));
  // Photos first, so the data never mentions one that isn't there.
  for (const name of used) {
    if (!inDrive.has(name) && phone.hasCover(name)) await context.drive.uploadPhoto(COVER_PREFIX + name, phone.coverUri(name));
  }
  const dataName = `${DATA_PREFIX}${phone.installId}.json`;
  const own = files.find(({ name }) => name === dataName);
  await context.drive.writeText(dataName, encodeBackup(data, { at: now.toISOString(), appVersion: phone.appVersion, legacyUnlimited: getInstallKindSync(db)?.legacyUnlimited ?? null }), own?.id);

  await tidy(context, files, own, read, used);
  return { account: { ...done, lastBackupAt: now.toISOString(), fingerprint }, restored: plans };
}

/**
 * Removes what the new backup makes unnecessary: older installations' data that
 * was just brought in and hasn't changed since, and photos nothing uses. It's
 * only tidying, so a failure here doesn't make the backup a failure.
 */
async function tidy({ drive }: Context, files: DriveFile[], own: DriveFile | undefined, read: DriveFile[], used: Set<string>) {
  const others = files.filter((file) => isData(file) && file.id !== own?.id);
  const included = others.filter((file) => read.some(({ id, modifiedTime }) => id === file.id && modifiedTime === file.modifiedTime));
  // Another phone's data may use photos this one doesn't have.
  const alone = others.length === included.length;
  const photos = alone ? files.filter((file) => isCover(file) && !used.has(file.name.slice(COVER_PREFIX.length))) : [];
  try {
    for (const { id } of [...included, ...photos]) await drive.remove(id);
  } catch (error) {
    console.warn('Could not tidy the backup', error);
  }
}

/** Adds everything in Drive to this phone. Removes nothing, so it can safely run again after a failure. */
async function restore({ db, drive, phone }: Context): Promise<{ plans: MergePlan[]; read: DriveFile[] }> {
  const files = await drive.list();
  const covers = new Map(files.filter(isCover).map((file) => [file.name.slice(COVER_PREFIX.length), file.id]));
  const plans: MergePlan[] = [];
  const read: DriveFile[] = [];

  for (const file of files.filter(isData)) {
    let backup;
    try {
      backup = readBackup(await drive.readText(file.id));
    } catch (error) {
      // A damaged one is left where it is. A newer app's is fine, and must not be replaced by what this app understands.
      if (!(error instanceof BackupFileError) || error.newer) throw error;
      console.warn('Skipped a damaged backup', file.name);
      continue;
    }
    // Free of the limit there means free of it here: restoring never takes that away, and never adds Pro.
    if (backup.legacyUnlimited !== false) await grantLegacyUnlimited(db);
    const current = await readBackupData(db);
    const plan = planMerge(backup.data, current, await listCategories(db));
    read.push(file);
    if (isEmptyMerge(plan)) continue;

    const events = [];
    for (const event of plan.merge.events) {
      const name = event.coverImageUri;
      const inDrive = name ? covers.get(name) : undefined;
      if (name && inDrive && !phone.hasCover(name)) await drive.downloadPhoto(inDrive, phone.coverUri(name));
      events.push({ ...event, coverImageUri: name && phone.hasCover(name) ? phone.coverUri(name) : null });
    }
    await applyMerge(db, { ...plan.merge, events });
    plans.push(plan);

    const previous = new Map(current.events.map(({ id, coverImageUri }) => [id, coverImageUri]));
    for (const { id, coverImageUri } of events) {
      const old = previous.get(id);
      if (old && coverNameOf(old) !== coverNameOf(coverImageUri)) phone.deleteCover(old);
    }
  }
  return { plans, read };
}

/** Deletes every backup of this account, from every phone. */
export async function deleteBackups(drive: Pick<Drive, 'list' | 'remove'>): Promise<void> {
  for (const { id } of await drive.list()) await drive.remove(id);
}
