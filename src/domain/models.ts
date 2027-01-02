import type { TargetInterval } from './calculations/activity-stats';
import type { CivilDate } from './calculations/civil-date';
import type { RecurrenceRule } from './calculations/recurrence';

/** Colour choices are stored as these keys; the theme maps each to light and dark shades. */
export const PALETTE_KEYS = ['coral', 'lavender', 'sage', 'sand', 'sky', 'rose', 'butter', 'mint', 'peach', 'stone'] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];

/** A Material Symbols name, e.g. 'cake'. */
export type IconName = string;

/** ISO 8601 timestamp in UTC, e.g. '2026-12-11T09:30:00.000Z'. */
export type Timestamp = string;

export interface Category {
  id: string;
  name: string;
  icon: IconName;
  colour: PaletteKey;
  isCustom: boolean;
  sortOrder: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ReminderSettings {
  /** Days before the date; 0 is on the day. */
  offsetsDays: number[];
  /** Local time of day, 'HH:mm'. */
  time: string;
}

/** 'countdown' counts down to a date; 'since' counts up from one. */
export type EventType = 'countdown' | 'since';

export interface DayEvent {
  id: string;
  title: string;
  type: EventType;
  categoryId: string | null;
  eventDate: CivilDate;
  icon: IconName | null;
  colour: PaletteKey | null;
  coverImageUri: string | null;
  /** Null for a one-off date. */
  recurrence: RecurrenceRule | null;
  reminders: ReminderSettings | null;
  isFavourite: boolean;
  isArchived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Activity {
  id: string;
  title: string;
  categoryId: string | null;
  icon: IconName | null;
  colour: PaletteKey | null;
  targetInterval: TargetInterval | null;
  reminders: ReminderSettings | null;
  isFavourite: boolean;
  isArchived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ActivityOccurrence {
  id: string;
  activityId: string;
  occurrenceDate: CivilDate;
  note: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type AppearancePreference = 'system' | 'light' | 'dark';

/** The app-wide highlight colour the user picks in Settings. */
export const ACCENT_KEYS = ['terracotta', 'sage', 'sky', 'lavender', 'clay'] as const;
export type AccentKey = (typeof ACCENT_KEYS)[number];

/**
 * The app's look (Settings → Theme). Classic is the plain light and dark look,
 * with the accent the user picks; the others are Days Tracker Pro's gradient
 * themes, each with its own light and dark version and highlight colour.
 */
export const THEME_KEYS = ['classic', 'ember', 'terracotta', 'nightSky'] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];
