import * as Linking from 'expo-linking';
import { useEffect } from 'react';

import { useToday } from '@/hooks/use-today';
import { useActivities, useCategories, useEvents } from '@/services/database';
import { setWidgetSnapshot, widgetsSupported } from '@/services/widgets';
import { useTheme } from '@/theme';

import { buildWidgetSnapshot } from './widget-snapshot';

/**
 * Keeps the home-screen widgets in step with what's stored: after any change to
 * an item, a log, a category or the accent, and each new day. Renders nothing.
 */
export function WidgetSync() {
  const events = useEvents();
  const activities = useActivities();
  const categories = useCategories();
  const { accentKey } = useTheme();
  const today = useToday();

  useEffect(() => {
    if (!widgetsSupported) return;
    if (events.status !== 'ready' || activities.status !== 'ready' || categories.status !== 'ready') return;
    const snapshot = buildWidgetSnapshot({
      events: events.data,
      activities: activities.data,
      categories: categories.data,
      accent: accentKey,
      today,
      link: (path) => Linking.createURL(path),
    });
    setWidgetSnapshot(snapshot).catch(() => {});
  }, [events, activities, categories, accentKey, today]);

  return null;
}
