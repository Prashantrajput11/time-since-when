import type { SQLiteDatabase } from 'expo-sqlite';

import type { Activity, ActivityOccurrence, Category, DayEvent } from '@/domain/models';

import { rowToActivity, rowToOccurrence, targetJson, type ActivityRow, type OccurrenceRow } from './activities';
import { listCategories } from './categories';
import { rowToEvent, ruleJson, type EventRow } from './events';
import { isPreference, type PreferenceKey } from './preferences';

/** Everything the user made or chose, archived items included. Built-in categories are left out: every install has them. */
export interface BackupData {
  categories: Category[];
  events: DayEvent[];
  activities: Activity[];
  occurrences: ActivityOccurrence[];
  /** Only the settings the user has changed. */
  preferences: Partial<Record<PreferenceKey, string>>;
}

/** What a restore writes: new rows, and newer versions of rows already here. */
export type BackupMerge = BackupData;

export async function readBackupData(db: SQLiteDatabase): Promise<BackupData> {
  const categories = (await listCategories(db)).filter((category) => category.isCustom);
  const events = await db.getAllAsync<EventRow>('SELECT * FROM events ORDER BY created_at');
  const activities = await db.getAllAsync<ActivityRow>('SELECT * FROM activities ORDER BY created_at');
  const occurrences = await db.getAllAsync<OccurrenceRow>('SELECT * FROM activity_occurrences ORDER BY occurrence_date, created_at');
  const preferences = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM preferences');
  return {
    categories,
    events: events.map(rowToEvent),
    activities: activities.map(rowToActivity),
    occurrences: occurrences.map(rowToOccurrence),
    preferences: Object.fromEntries(preferences.filter(({ key, value }) => isPreference(key, value)).map(({ key, value }) => [key, value])),
  };
}

const bit = (value: boolean) => (value ? 1 : 0);
const json = (value: object | null) => (value ? JSON.stringify(value) : null);

/**
 * Adds and updates what `merge` holds, all or nothing. Never deletes a row, and
 * never replaces a setting already chosen here. Updates rather than
 * "INSERT OR REPLACE", which would delete an activity's logs along with it.
 */
export async function applyMerge(db: SQLiteDatabase, merge: BackupMerge): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const category of merge.categories) {
      await db.runAsync(
        `INSERT INTO categories (id, name, icon, colour, is_custom, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, icon = excluded.icon, colour = excluded.colour,
           updated_at = excluded.updated_at`,
        category.id,
        category.name,
        category.icon,
        category.colour,
        category.sortOrder,
        category.createdAt,
        category.updatedAt,
      );
    }
    for (const event of merge.events) {
      await db.runAsync(
        `INSERT INTO events (id, title, type, category_id, event_date, icon, colour, cover_image_uri,
           recurrence_rule, reminder_settings, is_favourite, is_archived, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET title = excluded.title, type = excluded.type, category_id = excluded.category_id,
           event_date = excluded.event_date, icon = excluded.icon, colour = excluded.colour,
           cover_image_uri = excluded.cover_image_uri, recurrence_rule = excluded.recurrence_rule,
           reminder_settings = excluded.reminder_settings, is_favourite = excluded.is_favourite,
           is_archived = excluded.is_archived, updated_at = excluded.updated_at`,
        event.id,
        event.title,
        event.type,
        event.categoryId,
        event.eventDate,
        event.icon,
        event.colour,
        event.coverImageUri,
        ruleJson(event.recurrence),
        json(event.reminders),
        bit(event.isFavourite),
        bit(event.isArchived),
        event.createdAt,
        event.updatedAt,
      );
    }
    for (const activity of merge.activities) {
      await db.runAsync(
        `INSERT INTO activities (id, title, category_id, icon, colour, target_interval, reminder_settings,
           is_favourite, is_archived, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET title = excluded.title, category_id = excluded.category_id, icon = excluded.icon,
           colour = excluded.colour, target_interval = excluded.target_interval,
           reminder_settings = excluded.reminder_settings, is_favourite = excluded.is_favourite,
           is_archived = excluded.is_archived, updated_at = excluded.updated_at`,
        activity.id,
        activity.title,
        activity.categoryId,
        activity.icon,
        activity.colour,
        targetJson(activity.targetInterval),
        json(activity.reminders),
        bit(activity.isFavourite),
        bit(activity.isArchived),
        activity.createdAt,
        activity.updatedAt,
      );
    }
    for (const log of merge.occurrences) {
      await db.runAsync(
        `INSERT INTO activity_occurrences (id, activity_id, occurrence_date, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET occurrence_date = excluded.occurrence_date, note = excluded.note,
           updated_at = excluded.updated_at`,
        log.id,
        log.activityId,
        log.occurrenceDate,
        log.note,
        log.createdAt,
        log.updatedAt,
      );
    }
    for (const [key, value] of Object.entries(merge.preferences)) {
      await db.runAsync('INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING', key, value);
    }
  });
}
