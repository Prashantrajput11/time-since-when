import { useSQLiteContext } from 'expo-sqlite';
import { Alert } from 'react-native';

import type { CivilDate } from '@/domain/calculations';
import type { Activity } from '@/domain/models';
import { TITLE_MAX_LENGTH } from '@/features/common/look';
import { useLimitAlert } from '@/features/pro/limit-alert';
import { usePro } from '@/features/pro/pro-provider';
import { formatCount } from '@/lib/format-date';
import { haptics } from '@/lib/haptics';
import {
  addOccurrence,
  createActivity,
  deleteActivity,
  deleteOccurrence,
  setActivityArchived,
  setActivityFavourite,
  toActivityInput,
} from '@/services/database';

function reportError(what: string) {
  return (error: unknown) => {
    console.warn(what, error);
    Alert.alert(what, error instanceof Error ? error.message : 'Please try again.');
  };
}

/** What an activity card's buttons and menu do. */
export function useActivityActions() {
  const db = useSQLiteContext();
  const { activeLimit } = usePro();
  const limitAlert = useLimitAlert();

  return {
    toggleFavourite(activity: Activity) {
      haptics.tap();
      setActivityFavourite(db, activity.id, !activity.isFavourite).catch(reportError('Could not update favourites'));
    },

    /** One tap from Home: a log dated today, with no note. Resolves to its id, for Undo and Add note. */
    async logToday(activity: Pick<Activity, 'id'>, today: CivilDate): Promise<string | null> {
      try {
        const id = await addOccurrence(db, activity.id, { occurrenceDate: today, note: '' });
        haptics.success();
        return id;
      } catch (error) {
        reportError('Couldn’t save the log')(error);
        return null;
      }
    },

    /** Takes back a log just made. */
    undoLog(occurrenceId: string) {
      deleteOccurrence(db, occurrenceId).catch(reportError('Couldn’t undo the log'));
    },

    /** Archived items leave Home, search and the calendar until restored. Resolves to whether it worked. */
    async setArchived(activity: Activity, archived: boolean): Promise<boolean> {
      try {
        await setActivityArchived(db, activity.id, archived, new Date(), activeLimit);
        return true;
      } catch (error) {
        if (limitAlert(error)) return false;
        reportError(archived ? 'Could not archive' : 'Could not restore')(error);
        return false;
      }
    },

    /** Copies the settings, not the history: the copy starts unlogged. Resolves to its id. */
    async duplicate(activity: Activity): Promise<string | null> {
      try {
        return await createActivity(
          db,
          {
            ...toActivityInput(activity),
            title: `${activity.title} (copy)`.slice(0, TITLE_MAX_LENGTH),
            isFavourite: false,
          },
          null,
          new Date(),
          activeLimit,
        );
      } catch (error) {
        if (!limitAlert(error)) reportError('Could not duplicate')(error);
        return null;
      }
    },

    /** Asks first, saying how many logs go with it. */
    confirmDelete(activity: Activity, logCount: number, onDeleted?: () => void) {
      const logs = logCount === 0 ? '' : logCount === 1 ? ' Its log will be deleted too.' : ` Its ${formatCount(logCount)} logs will be deleted too.`;
      Alert.alert(`Delete “${activity.title}”?`, `${logs.trim()} This can’t be undone.`.trim(), [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteActivity(db, activity.id)
              .then(() => onDeleted?.())
              .catch(reportError('Could not delete'));
          },
        },
      ]);
    },
  };
}
