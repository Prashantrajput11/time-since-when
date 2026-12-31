import type { SQLiteDatabase } from 'expo-sqlite';

import { decideInstallKind, schemaVersionOf } from './install';
import { migrate } from './migrations';
import { decideOnboarding } from './onboarding';

export { ActiveLimitError, countActive } from './active-limit';
export {
  addOccurrence,
  createActivity,
  deleteActivity,
  deleteOccurrence,
  getActivity,
  getActivityDetail,
  listActivities,
  listOccurrences,
  listOccurrencesBetween,
  setActivityArchived,
  setActivityFavourite,
  toActivityInput,
  updateActivity,
  updateOccurrence,
  type ActivityDetail,
  type ActivityInput,
  type ActivityWithLogs,
  type OccurrenceInput,
} from './activities';
export { applyMerge, readBackupData, type BackupData, type BackupMerge } from './backup';
export {
  getBackupAccountSync,
  getBackupReminderSnoozeSync,
  saveBackupAccount,
  snoozeBackupReminder,
  type BackupAccount,
} from './backup-account';
export { createCategory, deleteCategory, listCategories, updateCategory, type CategoryInput } from './categories';
export {
  createEvent,
  deleteEvent,
  getEvent,
  listArchivedEvents,
  listEvents,
  setEventArchived,
  setEventFavourite,
  toEventInput,
  updateEvent,
  type EventInput,
} from './events';
export { newId } from './ids';
export { getInstallKindSync, grantLegacyUnlimited, type InstallKind } from './install';
export {
  useActivities,
  useActivityDetail,
  useArchive,
  useBackupAccount,
  useBackupReminderSnooze,
  useCategories,
  useEvent,
  useEvents,
  useInstallKind,
  useOnboarding,
  useOccurrencesBetween,
  usePreference,
  useStudioIntroDismissed,
  type ArchiveContents,
  type LiveResult,
} from './live';
export {
  dismissStudioIntro,
  getOnboardingSync,
  saveOnboarding,
  type OnboardingState,
  type OnboardingStep,
} from './onboarding';
export { getProAccessSync, saveProAccess } from './pro-access';
export { getPreferenceSync, isPreference, isTimeOfDay, setPreference, type HomeSort, type OnOff, type TimeOfDay, type WeekStart } from './preferences';

export const DATABASE_NAME = 'days-tracker.db';

/**
 * Passed to SQLiteProvider's onInit: runs before any screen reads the database.
 * Settles once whether this installation gets the first-run tour and, with
 * `decideInstallKind`, whether it ran the app before the free limit: both from
 * whether a database was already there.
 */
export async function initDatabase(db: SQLiteDatabase, options: { decideInstallKind?: boolean } = {}): Promise<void> {
  // Both are per connection, and foreign_keys can't change inside a transaction.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  // Read before migrating: a brand-new database is version 0 until then.
  const schemaVersionAtLaunch = await schemaVersionOf(db);
  await migrate(db);
  await decideOnboarding(db, schemaVersionAtLaunch);
  if (options.decideInstallKind) await decideInstallKind(db, schemaVersionAtLaunch);
}
