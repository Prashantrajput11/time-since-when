import { toItems } from '@/features/home/home-list';
import { useToday } from '@/hooks/use-today';
import { useActivities, useCategories, useEvents } from '@/services/database';

import { pickPaywallDay, type PaywallDay } from './paywall-day';

/** The user's day to draw Pro's widgets with, live. See pickPaywallDay. */
export function usePaywallDay(preferredKey?: string): PaywallDay {
  const today = useToday();
  const events = useEvents();
  const activities = useActivities();
  const categories = useCategories();
  const items = toItems(events.status === 'ready' ? events.data : [], activities.status === 'ready' ? activities.data : [], today);
  return pickPaywallDay(items, categories.status === 'ready' ? categories.data : [], preferredKey);
}
