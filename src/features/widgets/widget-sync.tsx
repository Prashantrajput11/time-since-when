import * as Linking from 'expo-linking';
import { useEffect, useMemo } from 'react';

import { addDays } from '@/domain/calculations';
import { usePro } from '@/features/pro/pro-state';
import { useToday } from '@/hooks/use-today';
import { useActivities, useCategories, useEvents, useOccurrencesBetween } from '@/services/database';
import { setWidgetSnapshot, widgetsSupported } from '@/services/widgets';
import { useTheme } from '@/theme';

import { buildWidgetSnapshot, WIDGET_RECENT_DAYS } from './widget-snapshot';

/**
 * Keeps the home-screen widgets in step with what's stored: after any change to
 * an item, a log, a category, the accent or Pro, and each new day. Renders nothing.
 */
export function WidgetSync() {
  const events = useEvents();
  const activities = useActivities();
  const categories = useCategories();
  const today = useToday();
  const weekStart = useMemo(() => addDays(today, -(WIDGET_RECENT_DAYS - 1)), [today]);
  const recent = useOccurrencesBetween(weekStart, today);
  const { accentKey } = useTheme();
  const { isPro, checked } = usePro();

  useEffect(() => {
    if (!widgetsSupported) return;
    if (events.status !== 'ready' || activities.status !== 'ready' || categories.status !== 'ready') return;
    // Until Google Play answers, don't tell the widgets Pro is gone.
    if (!checked) return;
    const snapshot = buildWidgetSnapshot({
      events: events.data,
      activities: activities.data,
      categories: categories.data,
      accent: accentKey,
      today,
      link: (path) => Linking.createURL(path),
      pro: isPro,
      recentLogs: recent.status === 'ready' ? recent.data : [],
    });
    setWidgetSnapshot(snapshot).catch(() => {});
  }, [events, activities, categories, recent, accentKey, today, isPro, checked]);

  return null;
}
