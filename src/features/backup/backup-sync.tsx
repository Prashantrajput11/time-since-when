import { addDatabaseChangeListener, useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { googleSupported } from '@/services/google';

import { runBackup } from './backup-runner';

const AFTER_OPENING_MS = 3000;
/** Long enough that a few changes in a row make one backup. */
const AFTER_CHANGE_MS = 5000;

// Not preferences: a failed backup writes there, which would start the next one at once, for ever.
// A changed setting goes along with the next backup.
const TABLES = new Set(['events', 'activities', 'activity_occurrences', 'categories']);

/**
 * Backs up by itself while someone is signed in: after opening the app, after
 * changes, and when leaving it. Renders nothing.
 */
export function BackupSync() {
  const db = useSQLiteContext();

  useEffect(() => {
    if (!googleSupported) return;
    let timer: ReturnType<typeof setTimeout>;
    const backUpIn = (delay: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => runBackup(db).catch(() => {}), delay);
    };
    backUpIn(AFTER_OPENING_MS);
    const changes = addDatabaseChangeListener(({ tableName }) => {
      if (TABLES.has(tableName)) backUpIn(AFTER_CHANGE_MS);
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') backUpIn(AFTER_OPENING_MS);
      if (state !== 'background') return;
      // Android holds timers while the app is in the background, so don't wait for one.
      clearTimeout(timer);
      runBackup(db).catch(() => {});
    });
    return () => {
      clearTimeout(timer);
      changes.remove();
      appState.remove();
    };
  }, [db]);

  return null;
}
