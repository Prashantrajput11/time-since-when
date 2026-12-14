import type { SQLiteDatabase } from 'expo-sqlite';

import { migrate } from './migrations';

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
export {
  useActivities,
  useActivityDetail,
  useArchive,
  useBackupAccount,
  useBackupReminderSnooze,
  useCategories,
  useEvent,
  useEvents,
  useOccurrencesBetween,
  usePreference,
  type ArchiveContents,
  type LiveResult,
} from './live';
export { getPreferenceSync, isPreference, isTimeOfDay, setPreference, type HomeSort, type OnOff, type TimeOfDay, type WeekStart } from './preferences';

export const DATABASE_NAME = 'days-tracker.db';

/** Passed to SQLiteProvider's onInit: runs before any screen reads the database. */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  // Both are per connection, and foreign_keys can't change inside a transaction.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
}
