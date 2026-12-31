import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ActionSheet } from '@/components/action-sheet';
import type { Activity } from '@/domain/models';
import { widgetsSupported } from '@/services/widgets';

import { useActivityActions } from './activity-actions';

interface ActivityMenuOptions {
  /** Home's pages have no heart button, so their menu starts with favourite. */
  withFavourite?: boolean;
  onDeleted?: () => void;
  /** After archiving, e.g. to offer Undo. */
  onArchived?: (activity: Activity) => void;
  showHistory?: boolean;
}

/** The ⋮ menu for an activity. Render `sheet` once per screen. */
export function useActivityMenu({ withFavourite, onDeleted, onArchived, showHistory = true }: ActivityMenuOptions = {}) {
  const router = useRouter();
  const actions = useActivityActions();
  const [target, setTarget] = useState<{ activity: Activity; logCount: number } | null>(null);

  const options = target
    ? [
        ...(withFavourite
          ? [
              {
                label: target.activity.isFavourite ? 'Remove from favourites' : 'Add to favourites',
                icon: target.activity.isFavourite ? 'heart_minus' : 'favorite',
                onPress: () => actions.toggleFavourite(target.activity),
              },
            ]
          : []),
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
        ...(widgetsSupported && !target.activity.isArchived
          ? [
              {
                label: 'Add a widget',
                icon: 'widgets',
                onPress: () => router.push({ pathname: '/widgets', params: { item: `activity:${target.activity.id}` } }),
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
