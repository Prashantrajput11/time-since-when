import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ActionSheet } from '@/components/action-sheet';
import type { DayEvent } from '@/domain/models';

import { useEventActions } from './event-actions';

interface EventMenuOptions {
  onDeleted?: () => void;
  /** After archiving, e.g. to offer Undo. */
  onArchived?: (event: DayEvent) => void;
}

/** The ⋮ menu for an event: Edit, Duplicate, Archive (or Restore), Delete. Render `sheet` once per screen. */
export function useEventMenu({ onDeleted, onArchived }: EventMenuOptions = {}) {
  const router = useRouter();
  const actions = useEventActions();
  const [target, setTarget] = useState<DayEvent | null>(null);

  const sheet = (
    <ActionSheet
      visible={target !== null}
      title={target?.title}
      onClose={() => setTarget(null)}
      options={
        target
          ? [
              { label: 'Edit', icon: 'edit', onPress: () => router.push({ pathname: '/event/[id]/edit', params: { id: target.id } }) },
              { label: 'Duplicate', icon: 'content_copy', onPress: () => void actions.duplicate(target) },
              target.isArchived
                ? { label: 'Restore', icon: 'unarchive', onPress: () => void actions.setArchived(target, false) }
                : {
                    label: 'Archive',
                    icon: 'inventory_2',
                    onPress: () => {
                      void actions.setArchived(target, true).then((done) => done && onArchived?.(target));
                    },
                  },
              { label: 'Delete', icon: 'delete', destructive: true, onPress: () => actions.confirmDelete(target, onDeleted) },
            ]
          : []
      }
    />
  );

  return { open: (event: DayEvent) => setTarget(event), sheet };
}
