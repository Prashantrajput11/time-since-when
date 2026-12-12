import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { DayEvent } from '@/domain/models';
import { itemHref } from '@/features/common/item-row';
import { useToday } from '@/hooks/use-today';
import { useActivities, useEvents, usePreference, type ActivityWithLogs } from '@/services/database';
import {
  getNotificationPermission,
  onPermissionGranted,
  onReminderTap,
  requestNotificationPermission,
  syncReminders,
  type PermissionState,
} from '@/services/notifications';

import { activitySource, eventSource, planReminders, timeNow, type ReminderSource } from './reminder-plan';

export const reminderSources = (events: readonly DayEvent[], activities: readonly ActivityWithLogs[]): ReminderSource[] => [
  ...events.map(eventSource),
  ...activities.map(activitySource),
];

/** Bumps when the app comes back to the front, or when notifications are allowed. */
function useWake(): number {
  const [wake, setWake] = useState(0);
  useEffect(() => {
    const bump = () => setWake((n) => n + 1);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') bump();
    });
    const unsubscribe = onPermissionGranted(bump);
    return () => {
      subscription.remove();
      unsubscribe();
    };
  }, []);
  return wake;
}

/**
 * Keeps the phone's scheduled reminders in step with what's stored: after any
 * change, each day, and whenever the app returns to the front. Renders nothing.
 */
export function ReminderSync() {
  const events = useEvents();
  const activities = useActivities();
  const [enabled] = usePreference('reminders');
  const today = useToday();
  const wake = useWake();

  useEffect(() => {
    if (events.status !== 'ready' || activities.status !== 'ready') return;
    const plan =
      enabled === 'on' ? planReminders(reminderSources(events.data, activities.data), { today, now: timeNow() }) : [];
    syncReminders(plan).catch(() => {});
  }, [events, activities, enabled, today, wake]);

  return null;
}

/** Opens the countdown, since day or activity a tapped reminder is about. */
export function useReminderTaps() {
  const router = useRouter();
  useEffect(() => onReminderTap((target) => router.push(itemHref(target))), [router]);
}

/** Whether reminders can show, kept current when the user changes it in the phone's settings. */
export function useNotificationPermission() {
  const [state, setState] = useState<PermissionState | 'checking'>('checking');
  useEffect(() => {
    let alive = true;
    const check = () =>
      getNotificationPermission()
        .then((next) => alive && setState(next))
        .catch(() => {});
    check();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') check();
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  const request = async (): Promise<PermissionState> => {
    const next = await requestNotificationPermission();
    setState(next);
    return next;
  };
  return { state, request };
}
