import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ActionSheet } from '@/components/action-sheet';
import type { Activity } from '@/domain/models';

import { useActivityActions } from './activity-actions';

interface ActivityMenuOptions {
  onDeleted?: () => void;
  /** After archiving, e.g. to offer Undo. */
  onArchived?: (activity: Activity) => void;
  showHistory?: boolean;
}

/** The ⋮ menu for an activity. Render `sheet` once per screen. */
export function useActivityMenu({ onDeleted, onArchived, showHistory = true }: ActivityMenuOptions = {}) {
  const router = useRouter();
  const actions = useActivityActions();
  const [target, setTarget] = useState<{ activity: Activity; logCount: number } | null>(null);

  const options = target
    ? [
        {
          label: 'Edit',
          icon: 'edit',
          onPress: () => router.push({ pathname: '/activity/[id]/edit', params: { id: target.activity.id } }),
        },
        ...(showHistory
          ? [
              {
                label: 'History',
                icon: 'history',
                onPress: () => router.push({ pathname: '/activity/[id]/history', params: { id: target.activity.id } }),
              },
            ]
          : []),
        { label: 'Duplicate', icon: 'content_copy', onPress: () => void actions.duplicate(target.activity) },
        target.activity.isArchived
          ? { label: 'Restore', icon: 'unarchive', onPress: () => void actions.setArchived(target.activity, false) }
          : {
              label: 'Archive',
              icon: 'inventory_2',
              onPress: () => {
                void actions.setArchived(target.activity, true).then((done) => done && onArchived?.(target.activity));
              },
            },
        {
          label: 'Delete',
          icon: 'delete',
          destructive: true,
          onPress: () => actions.confirmDelete(target.activity, target.logCount, onDeleted),
        },
      ]
    : [];

  const sheet = <ActionSheet visible={target !== null} title={target?.activity.title} onClose={() => setTarget(null)} options={options} />;

  return { open: (activity: Activity, logCount: number) => setTarget({ activity, logCount }), sheet };
}
