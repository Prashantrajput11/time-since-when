import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Share } from 'react-native';

import type { DayEvent } from '@/domain/models';
import { TITLE_MAX_LENGTH } from '@/features/common/look';
import { formatLongDateWithYear } from '@/lib/format-date';
import { haptics } from '@/lib/haptics';
import { createEvent, deleteEvent, setEventArchived, setEventFavourite, toEventInput } from '@/services/database';

import { deleteCoverImage, storeCoverImage } from './cover-images';
import type { EventView } from './event-view';

function reportError(what: string) {
  return (error: unknown) => {
    console.warn(what, error);
    Alert.alert(what, error instanceof Error ? error.message : 'Please try again.');
  };
}

/** What a card's buttons and the detail screen's menu do. */
export function useEventActions() {
  const db = useSQLiteContext();

  return {
    toggleFavourite(event: DayEvent) {
      haptics.tap();
      setEventFavourite(db, event.id, !event.isFavourite).catch(reportError('Could not update favourites'));
    },

    /** Archived items leave Home, search and the calendar until restored. Resolves to whether it worked. */
    async setArchived(event: DayEvent, archived: boolean): Promise<boolean> {
      try {
        await setEventArchived(db, event.id, archived);
        return true;
      } catch (error) {
        reportError(archived ? 'Could not archive' : 'Could not restore')(error);
        return false;
      }
    },

    /** Resolves to the new event's id. */
    async duplicate(event: DayEvent): Promise<string | null> {
      let cover: string | null = null;
      try {
        cover = event.coverImageUri ? await storeCoverImage(event.coverImageUri) : null;
        return await createEvent(db, {
          ...toEventInput(event),
          title: `${event.title} (copy)`.slice(0, TITLE_MAX_LENGTH),
          coverImageUri: cover,
          isFavourite: false,
        });
      } catch (error) {
        deleteCoverImage(cover);
        reportError('Could not duplicate')(error);
        return null;
      }
    },

    /** Asks first; deletion can't be undone. */
    confirmDelete(event: DayEvent, onDeleted?: () => void) {
      Alert.alert(`Delete “${event.title}”?`, 'This can’t be undone.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteEvent(db, event.id)
              .then(() => {
                deleteCoverImage(event.coverImageUri);
                onDeleted?.();
              })
              .catch(reportError('Could not delete'));
          },
        },
      ]);
    },

    share(view: EventView) {
      const { event } = view;
      const count = view.state.kind === 'today' ? 'today' : `${view.value} ${view.unit}`;
      const message =
        event.type === 'since'
          ? `${event.title}: ${count} since ${formatLongDateWithYear(event.eventDate)}`
          : `${event.title}: ${count} (${formatLongDateWithYear(view.focusDate)})`;
      Share.share({ message }).catch(() => {});
    },
  };
}
