import type { SQLiteDatabase } from 'expo-sqlite';

import { ACCENT_KEYS, THEME_KEYS, type AccentKey, type AppearancePreference, type ThemeKey } from '@/domain/models';

/** How Home orders its cards. 'smart' is the default order (docs/DECISIONS.md). */
export type HomeSort = 'smart' | 'name' | 'recent';
export type WeekStart = 'monday' | 'sunday';
export type OnOff = 'on' | 'off';
/** Whether Days Tracker Pro has been offered after a first save yet. */
export type ProOffer = 'waiting' | 'shown';
/** Local time of day, 'HH:mm'. */
export type TimeOfDay = string;

/** '09:00', '23:59'; not '9:00' or '24:00'. */
export const isTimeOfDay = (value: string): value is TimeOfDay => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export interface PreferenceValues {
  appearance: AppearancePreference;
  accent: AccentKey;
  /** A Pro theme stays saved without Pro, but only shows while Pro is owned. */
  theme: ThemeKey;
  homeSort: HomeSort;
  weekStart: WeekStart;
  /** Off pauses every reminder without forgetting them. */
  reminders: OnOff;
  /** The time new reminders start with. */
  reminderTime: TimeOfDay;
  proOffer: ProOffer;
}

export type PreferenceKey = keyof PreferenceValues;

const DEFAULTS: PreferenceValues = {
  appearance: 'system',
  accent: 'terracotta',
  theme: 'classic',
  homeSort: 'smart',
  weekStart: 'monday',
  reminders: 'on',
  reminderTime: '09:00',
  proOffer: 'waiting',
};

const oneOf =
  <T extends string>(values: readonly T[]) =>
  (value: string): value is T =>
    (values as readonly string[]).includes(value);

const VALIDATORS: { [K in PreferenceKey]: (value: string) => value is PreferenceValues[K] } = {
  appearance: oneOf<AppearancePreference>(['system', 'light', 'dark']),
  accent: oneOf<AccentKey>(ACCENT_KEYS),
  theme: oneOf<ThemeKey>(THEME_KEYS),
  homeSort: oneOf<HomeSort>(['smart', 'name', 'recent']),
  weekStart: oneOf<WeekStart>(['monday', 'sunday']),
  reminders: oneOf<OnOff>(['on', 'off']),
  reminderTime: isTimeOfDay,
  proOffer: oneOf<ProOffer>(['waiting', 'shown']),
};

/** For values from outside the app, e.g. a backup file. */
export const isPreference = (key: string, value: unknown): key is PreferenceKey =>
  Object.hasOwn(VALIDATORS, key) && typeof value === 'string' && VALIDATORS[key as PreferenceKey](value);

/** Synchronous so the first frame already has the right theme. */
export function getPreferenceSync<K extends PreferenceKey>(db: SQLiteDatabase, key: K): PreferenceValues[K] {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM preferences WHERE key = ?', key);
  return row && VALIDATORS[key](row.value) ? row.value : DEFAULTS[key];
}

export async function setPreference<K extends PreferenceKey>(db: SQLiteDatabase, key: K, value: PreferenceValues[K]): Promise<void> {
  await db.runAsync(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}
