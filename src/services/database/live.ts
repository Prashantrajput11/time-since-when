import { addDatabaseChangeListener, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import type { CivilDate } from '@/domain/calculations';
import type { ActivityOccurrence, Category, DayEvent } from '@/domain/models';

import {
  getActivityDetail,
  listActivities,
  listOccurrencesBetween,
  type ActivityDetail,
  type ActivityWithLogs,
} from './activities';
import { getBackupAccountSync, getBackupReminderSnoozeSync, type BackupAccount } from './backup-account';
import { listCategories } from './categories';
import { getEvent, listArchivedEvents, listEvents } from './events';
import { getInstallKindSync, type InstallKind } from './install';
import { getOnboardingSync, getStudioIntroDismissedSync, type OnboardingState } from './onboarding';
import { getPreferenceSync, setPreference, type PreferenceKey, type PreferenceValues } from './preferences';

export type LiveResult<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: Error };

/**
 * Loads once, then again whenever one of `tables` changes, so every screen
 * shows the stored data without manual refreshes. Changes that arrive during a
 * load lead to one more load after it, however many there were: restoring a
 * backup changes hundreds of rows at once.
 */
function subscribe<T>(
  db: SQLiteDatabase,
  tables: readonly string[],
  load: (db: SQLiteDatabase) => Promise<T>,
  onResult: (result: LiveResult<T>) => void,
): () => void {
  let active = true;
  let loading = false;
  let changedSince = false;
  const finish = (result: LiveResult<T>) => {
    loading = false;
    if (!active) return;
    if (changedSince) run();
    else onResult(result);
  };
  const run = () => {
    if (loading) {
      changedSince = true;
      return;
    }
    loading = true;
    changedSince = false;
    load(db).then(
      (data) => finish({ status: 'ready', data }),
      (error: unknown) => finish({ status: 'error', error: error instanceof Error ? error : new Error(String(error)) }),
    );
  };
  run();
  const subscription = addDatabaseChangeListener((change) => {
    if (tables.includes(change.tableName)) run();
  });
  return () => {
    active = false;
    subscription.remove();
  };
}

export function useEvents(): LiveResult<DayEvent[]> {
  const db = useSQLiteContext();
  const [result, setResult] = useState<LiveResult<DayEvent[]>>({ status: 'loading' });
  useEffect(() => subscribe(db, ['events'], listEvents, setResult), [db]);
  return result;
}

/** `data` is null once loaded if the event doesn't exist (e.g. it was just deleted). */
export function useEvent(id: string): LiveResult<DayEvent | null> {
  const db = useSQLiteContext();
  const [result, setResult] = useState<LiveResult<DayEvent | null>>({ status: 'loading' });
  useEffect(() => subscribe(db, ['events'], (database) => getEvent(database, id), setResult), [db, id]);
  return result;
}

export function useCategories(): LiveResult<Category[]> {
  const db = useSQLiteContext();
  const [result, setResult] = useState<LiveResult<Category[]>>({ status: 'loading' });
  useEffect(() => subscribe(db, ['categories'], listCategories, setResult), [db]);
  return result;
}

const ACTIVITY_TABLES = ['activities', 'activity_occurrences'] as const;

/** Activities that aren't archived, each with a summary of its logs. */
export function useActivities(): LiveResult<ActivityWithLogs[]> {
  const db = useSQLiteContext();
  const [result, setResult] = useState<LiveResult<ActivityWithLogs[]>>({ status: 'loading' });
  useEffect(() => subscribe(db, ACTIVITY_TABLES, listActivities, setResult), [db]);
  return result;
}

/** An activity with its whole history. `data` is null once loaded if it doesn't exist. */
export function useActivityDetail(id: string): LiveResult<ActivityDetail | null> {
  const db = useSQLiteContext();
  const [result, setResult] = useState<LiveResult<ActivityDetail | null>>({ status: 'loading' });
  useEffect(() => subscribe(db, ACTIVITY_TABLES, (database) => getActivityDetail(database, id), setResult), [db, id]);
  return result;
}

/** Logs of activities that aren't archived, from `from` to `to` inclusive. */
export function useOccurrencesBetween(from: CivilDate, to: CivilDate): LiveResult<ActivityOccurrence[]> {
  const db = useSQLiteContext();
  const [result, setResult] = useState<LiveResult<ActivityOccurrence[]>>({ status: 'loading' });
  useEffect(
    () => subscribe(db, ACTIVITY_TABLES, (database) => listOccurrencesBetween(database, from, to), setResult),
    [db, from, to],
  );
  return result;
}

export interface ArchiveContents {
  events: DayEvent[];
  activities: ActivityWithLogs[];
}

/** Everything archived. */
export function useArchive(): LiveResult<ArchiveContents> {
  const db = useSQLiteContext();
  const [result, setResult] = useState<LiveResult<ArchiveContents>>({ status: 'loading' });
  useEffect(
    () =>
      subscribe(
        db,
        ['events', ...ACTIVITY_TABLES],
        async (database) => ({
          events: await listArchivedEvents(database),
          activities: await listActivities(database, { archived: true }),
        }),
        setResult,
      ),
    [db],
  );
  return result;
}

/**
 * A stored preference and its setter. Read synchronously, so the first frame
 * is right, and kept in step when another screen changes it.
 */
export function usePreference<K extends PreferenceKey>(key: K): [PreferenceValues[K], (value: PreferenceValues[K]) => void] {
  const db = useSQLiteContext();
  const [value, setValue] = useState(() => getPreferenceSync(db, key));
  useEffect(() => {
    const subscription = addDatabaseChangeListener((change) => {
      if (change.tableName === 'preferences') setValue(getPreferenceSync(db, key));
    });
    return () => subscription.remove();
  }, [db, key]);
  const update = (next: PreferenceValues[K]) => {
    setValue(next);
    setPreference(db, key, next).catch((error: unknown) => console.warn('Could not save the setting', error));
  };
  return [value, update];
}

/** Who is signed in for the backup, and how it's going. Null when signed out. */
export function useBackupAccount(): BackupAccount | null {
  return useStoredValue(getBackupAccountSync);
}

/** The day "Not now" was last tapped on Home's backup reminder. */
export function useBackupReminderSnooze(): CivilDate | null {
  return useStoredValue(getBackupReminderSnoozeSync);
}

/** Where the first-run tour stands. */
export function useOnboarding(): OnboardingState {
  return useStoredValue(getOnboardingSync);
}

/** Whether an older installation has put away the "Meet Widget Studio" card. */
export function useStudioIntroDismissed(): boolean {
  return useStoredValue(getStudioIntroDismissedSync);
}

/** Whether this installation is free of the active-item limit for good; null until decided. */
export function useInstallKind(): InstallKind | null {
  return useStoredValue(getInstallKindSync);
}

/** Something kept in the preferences table, read synchronously and kept current. */
function useStoredValue<T>(read: (db: SQLiteDatabase) => T): T {
  const db = useSQLiteContext();
  const [value, setValue] = useState(() => read(db));
  useEffect(() => {
    const subscription = addDatabaseChangeListener((change) => {
      if (change.tableName === 'preferences') setValue(read(db));
    });
    return () => subscription.remove();
  }, [db, read]);
  return value;
}
