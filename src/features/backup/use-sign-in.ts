import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import { getBackupAccountSync } from '@/services/database';
import { requestNotificationPermission } from '@/services/notifications';

import { describeRestored, type MergePlan } from './backup-merge';
import { describeFailure, signIn } from './backup-runner';

const hasReminders = (plans: readonly MergePlan[]) =>
  plans.some(({ merge }) => [...merge.events, ...merge.activities].some(({ reminders }) => reminders !== null));

/** Signs in and says what happened. Never throws. */
async function signInAndTell(db: SQLiteDatabase): Promise<void> {
  try {
    const result = await signIn(db);
    if (result.kind === 'cancelled') return;
    if (result.kind === 'backupFailed') {
      Alert.alert('You’re signed in, but nothing is saved yet', `${result.reason} It’s tried again by itself.`);
      return;
    }
    const restored = describeRestored(result.restored);
    const saved = getBackupAccountSync(db)?.lastBackupAt;
    const message = restored
      ? `${restored} From now on, every change is saved by itself.`
      : saved
        ? 'Your days are saved in your Google Drive. From now on, every change is saved by itself.'
        : 'Your days are saved in your Google Drive as you add them.';
    // A new phone hasn't been asked yet, and without it the reminders that came back would stay silent.
    const onPress = hasReminders(result.restored) ? () => void requestNotificationPermission().catch(() => {}) : undefined;
    Alert.alert(restored ? 'Your days are back' : 'You’re signed in', message, [{ text: 'OK', onPress }]);
  } catch (error) {
    console.warn('Could not sign in', error);
    Alert.alert('Couldn’t sign in', `${describeFailure(error)} Please try again.`);
  }
}

/** Continue with Google, with its messages. */
export function useSignIn() {
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);
  const start = () => {
    setBusy(true);
    void signInAndTell(db).then(() => setBusy(false));
  };
  return { busy, start };
}
