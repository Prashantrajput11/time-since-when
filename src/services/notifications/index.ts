import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { parseDate } from '@/domain/calculations';
import type { PlannedReminder } from '@/features/reminders/reminder-plan';

/** Reminders only exist on phones; on the web preview every call here does nothing. */
export const notificationsSupported = Platform.OS === 'android' || Platform.OS === 'ios';

const CHANNEL_ID = 'reminders';
/** Every notification this app schedules starts with this, so others are never touched. */
const PREFIX = 'reminder:';

export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'unsupported';

/** Show reminders that arrive while the app is open, as when it's closed. Call once at startup. */
export function configureNotifications() {
  if (!notificationsSupported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      // On Android, no sound also means no heads-up banner.
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Android 13+ shows the permission prompt only once a channel exists. */
async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Reminders',
    description: 'The reminders you set for your days',
    // eslint-disable-next-line import/namespace -- it is exported (see the package's index.d.ts); the lint resolver misses it
    importance: Notifications.AndroidImportance.HIGH,
  });
}

function toState(response: Notifications.NotificationPermissionsStatus): PermissionState {
  if (response.granted) return 'granted';
  return response.canAskAgain ? 'undetermined' : 'denied';
}

export async function getNotificationPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  return toState(await Notifications.getPermissionsAsync());
}

const grantListeners = new Set<() => void>();

/** Called when the user allows notifications from inside the app, so reminders can be scheduled at once. */
export function onPermissionGranted(listener: () => void): () => void {
  grantListeners.add(listener);
  return () => grantListeners.delete(listener);
}

/** Asks if it still can; otherwise reports 'denied', and only the phone's settings can change it. */
export async function requestNotificationPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return toState(current);
  const state = toState(await Notifications.requestPermissionsAsync());
  if (state === 'granted') grantListeners.forEach((listener) => listener());
  return state;
}

/** The app's page in the phone's settings, where notifications can be turned back on. */
export const openNotificationSettings = () => Linking.openSettings();

/** The local moment a planned reminder fires. */
function fireDate({ date, time }: PlannedReminder): Date {
  const { year, month, day } = parseDate(date);
  const [hours, minutes] = time.split(':').map(Number);
  const local = new Date(year, month - 1, day, hours, minutes);
  local.setFullYear(year);
  return local;
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Makes the phone's scheduled reminders match `plan`: cancels the ones no
 * longer wanted and schedules the missing ones. Calls run one after another,
 * so two quick changes can't schedule the same reminder twice.
 */
export function syncReminders(plan: readonly PlannedReminder[]): Promise<void> {
  const run = async () => {
    if (!notificationsSupported) return;
    // Without permission nothing would show; the next sync after it's granted schedules them.
    if ((await getNotificationPermission()) !== 'granted') return;
    await ensureChannel();
    const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).filter((request) =>
      request.identifier.startsWith(PREFIX),
    );
    const wanted = new Set(plan.map((reminder) => reminder.identifier));
    const have = new Set(scheduled.map((request) => request.identifier));
    for (const request of scheduled) {
      if (!wanted.has(request.identifier)) await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
    for (const reminder of plan) {
      if (have.has(reminder.identifier)) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.identifier,
        content: { title: reminder.title, body: reminder.body, data: { kind: reminder.target.kind, id: reminder.target.id } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireDate(reminder), channelId: CHANNEL_ID },
      });
    }
  };
  const next = queue.then(run, run);
  queue = next.catch((error: unknown) => console.warn('Could not schedule reminders', error));
  return next;
}

export interface ReminderTarget {
  kind: 'event' | 'activity';
  id: string;
}

function targetOf(response: Notifications.NotificationResponse): ReminderTarget | null {
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const { kind, id } = response.notification.request.content.data ?? {};
  return (kind === 'event' || kind === 'activity') && typeof id === 'string' ? { kind, id } : null;
}

/**
 * Calls `open` with what a tapped reminder is about: once for the tap that
 * launched the app, then for each tap while it runs. Returns a cleanup.
 */
export function onReminderTap(open: (target: ReminderTarget) => void): () => void {
  if (!notificationsSupported) return () => {};
  let active = true;
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      const target = response ? targetOf(response) : null;
      if (!active || !target) return;
      open(target);
      // Otherwise the same tap would be handled again on the next launch.
      return Notifications.clearLastNotificationResponseAsync();
    })
    .catch(() => {});
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const target = targetOf(response);
    if (!target) return;
    open(target);
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  });
  return () => {
    active = false;
    subscription.remove();
  };
}
