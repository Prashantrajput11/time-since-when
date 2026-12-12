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
  useCategories,
  useEvent,
  useEvents,
  useOccurrencesBetween,
  usePreference,
  type ArchiveContents,
  type LiveResult,
} from './live';
export { getPreferenceSync, isTimeOfDay, setPreference, type HomeSort, type OnOff, type TimeOfDay, type WeekStart } from './preferences';

export const DATABASE_NAME = 'days-tracker.db';

/** Passed to SQLiteProvider's onInit: runs before any screen reads the database. */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  // Both are per connection, and foreign_keys can't change inside a transaction.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
}
