import type { SQLiteDatabase } from 'expo-sqlite';

import { isCivilDate, isValidTarget, type CivilDate, type LogSummary, type TargetInterval } from '@/domain/calculations';
import type { Activity, ActivityOccurrence } from '@/domain/models';

import { ActiveLimitError, limitParams, UNDER_LIMIT_SQL } from './active-limit';
import { newId } from './ids';
import { isPaletteKey, parseJson, parseReminders } from './parse';

export interface ActivityRow {
  id: string;
  title: string;
  category_id: string | null;
  icon: string | null;
  colour: string | null;
  target_interval: string | null;
  reminder_settings: string | null;
  is_favourite: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

export interface OccurrenceRow {
  id: string;
  activity_id: string;
  occurrence_date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

/** Everything the user edits on an activity. Logs are stored separately. */
export type ActivityInput = Omit<Activity, 'id' | 'isArchived' | 'createdAt' | 'updatedAt'>;

/** One log as the user enters it. */
export interface OccurrenceInput {
  occurrenceDate: CivilDate;
  note: string | null;
}

/** An activity with what Home needs from its logs, without loading them all. */
export interface ActivityWithLogs {
  activity: Activity;
  logs: LogSummary;
}

/** An activity and its full history, newest log first. */
export interface ActivityDetail {
  activity: Activity;
  occurrences: ActivityOccurrence[];
}

/** A stored target that is unreadable or invalid becomes "no target". */
function parseTarget(value: string | null): TargetInterval | null {
  const parsed = parseJson(value) as Partial<TargetInterval> | null;
  if (!parsed || typeof parsed !== 'object') return null;
  const target: TargetInterval = { frequency: parsed.frequency as TargetInterval['frequency'], interval: Number(parsed.interval) };
  return isValidTarget(target) ? target : null;
}

export function rowToActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    title: row.title,
    categoryId: row.category_id,
    icon: row.icon,
    colour: isPaletteKey(row.colour) ? row.colour : null,
    targetInterval: parseTarget(row.target_interval),
    reminders: parseReminders(row.reminder_settings),
    isFavourite: row.is_favourite === 1,
    isArchived: row.is_archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function rowToOccurrence(row: OccurrenceRow): ActivityOccurrence {
  return {
    id: row.id,
    activityId: row.activity_id,
    occurrenceDate: row.occurrence_date,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The user-editable part of a stored activity, e.g. to duplicate it. */
export function toActivityInput(activity: Activity): ActivityInput {
  const { id: _id, isArchived: _archived, createdAt: _created, updatedAt: _updated, ...input } = activity;
  return input;
}

function checkActivity(input: ActivityInput) {
  if (!input.title.trim()) throw new Error('An activity needs a name.');
  if (input.targetInterval && !isValidTarget(input.targetInterval)) throw new Error('Not a valid target.');
}

/** Trims the note and drops an empty one. */
function cleanOccurrence(input: OccurrenceInput): OccurrenceInput {
  if (!isCivilDate(input.occurrenceDate)) throw new Error(`Not a valid date: ${input.occurrenceDate}`);
  const note = input.note?.trim();
  return { occurrenceDate: input.occurrenceDate, note: note ? note : null };
}

export const targetJson = (target: TargetInterval | null) =>
  target ? JSON.stringify({ frequency: target.frequency, interval: target.interval }) : null;

/** Activities that aren't archived (or, with `archived`, only those that are), each with a summary of its logs. */
export async function listActivities(db: SQLiteDatabase, { archived = false } = {}): Promise<ActivityWithLogs[]> {
  const rows = await db.getAllAsync<ActivityRow & { log_count: number; first_log: string | null; last_log: string | null }>(
    `SELECT a.*, COUNT(o.id) AS log_count, MIN(o.occurrence_date) AS first_log, MAX(o.occurrence_date) AS last_log
     FROM activities a LEFT JOIN activity_occurrences o ON o.activity_id = a.id
     WHERE a.is_archived = ?
     GROUP BY a.id
     ORDER BY a.updated_at DESC`,
    archived ? 1 : 0,
  );
  return rows.map((row) => ({
    activity: rowToActivity(row),
    logs: { count: row.log_count, first: row.first_log, last: row.last_log },
  }));
}

export async function getActivity(db: SQLiteDatabase, id: string): Promise<Activity | null> {
  const row = await db.getFirstAsync<ActivityRow>('SELECT * FROM activities WHERE id = ?', id);
  return row ? rowToActivity(row) : null;
}

/** Newest first; logs on the same day by when they were recorded, newest first. */
export async function listOccurrences(db: SQLiteDatabase, activityId: string): Promise<ActivityOccurrence[]> {
  const rows = await db.getAllAsync<OccurrenceRow>(
    'SELECT * FROM activity_occurrences WHERE activity_id = ? ORDER BY occurrence_date DESC, created_at DESC',
    activityId,
  );
  return rows.map(rowToOccurrence);
}

export async function getActivityDetail(db: SQLiteDatabase, id: string): Promise<ActivityDetail | null> {
  const activity = await getActivity(db, id);
  return activity ? { activity, occurrences: await listOccurrences(db, id) } : null;
}

async function insertOccurrence(db: SQLiteDatabase, activityId: string, input: OccurrenceInput, timestamp: string) {
  const id = newId();
  await db.runAsync(
    `INSERT INTO activity_occurrences (id, activity_id, occurrence_date, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    id,
    activityId,
    input.occurrenceDate,
    input.note,
    timestamp,
    timestamp,
  );
  return id;
}

/**
 * Creates the activity and, when given, its first log, together. Throws
 * `ActiveLimitError`, saving nothing, when there are already `activeLimit` active items.
 */
export async function createActivity(
  db: SQLiteDatabase,
  input: ActivityInput,
  firstLog: OccurrenceInput | null = null,
  now: Date = new Date(),
  activeLimit: number | null = null,
): Promise<string> {
  checkActivity(input);
  const log = firstLog ? cleanOccurrence(firstLog) : null;
  const id = newId();
  const timestamp = now.toISOString();
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO activities (id, title, category_id, icon, colour, target_interval, reminder_settings,
         is_favourite, is_archived, created_at, updated_at)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ? WHERE ${UNDER_LIMIT_SQL}`,
      id,
      input.title.trim(),
      input.categoryId,
      input.icon,
      input.colour,
      targetJson(input.targetInterval),
      input.reminders ? JSON.stringify(input.reminders) : null,
      input.isFavourite ? 1 : 0,
      timestamp,
      timestamp,
      ...limitParams(activeLimit),
    );
    if (result.changes === 0 && activeLimit !== null) throw new ActiveLimitError(activeLimit);
    if (log) await insertOccurrence(db, id, log, timestamp);
  });
  return id;
}

export async function updateActivity(db: SQLiteDatabase, id: string, input: ActivityInput, now: Date = new Date()): Promise<void> {
  checkActivity(input);
  await db.runAsync(
    `UPDATE activities SET title = ?, category_id = ?, icon = ?, colour = ?, target_interval = ?,
       reminder_settings = ?, is_favourite = ?, updated_at = ?
     WHERE id = ?`,
    input.title.trim(),
    input.categoryId,
    input.icon,
    input.colour,
    targetJson(input.targetInterval),
    input.reminders ? JSON.stringify(input.reminders) : null,
    input.isFavourite ? 1 : 0,
    now.toISOString(),
    id,
  );
}

export async function setActivityFavourite(db: SQLiteDatabase, id: string, isFavourite: boolean, now: Date = new Date()) {
  await db.runAsync('UPDATE activities SET is_favourite = ?, updated_at = ? WHERE id = ?', isFavourite ? 1 : 0, now.toISOString(), id);
}

/**
 * Archived activities leave Home, the calendar and search, and come back with
 * `archived = false`, which throws `ActiveLimitError`, changing nothing, when
 * there are already `activeLimit` active items.
 */
export async function setActivityArchived(
  db: SQLiteDatabase,
  id: string,
  archived: boolean,
  now: Date = new Date(),
  activeLimit: number | null = null,
) {
  if (archived) {
    await db.runAsync('UPDATE activities SET is_archived = 1, updated_at = ? WHERE id = ?', now.toISOString(), id);
    return;
  }
  const result = await db.runAsync(
    `UPDATE activities SET is_archived = 0, updated_at = ? WHERE id = ? AND (is_archived = 0 OR ${UNDER_LIMIT_SQL})`,
    now.toISOString(),
    id,
    ...limitParams(activeLimit),
  );
  if (result.changes === 0 && activeLimit !== null && (await getActivity(db, id))) throw new ActiveLimitError(activeLimit);
}

/** Logs from `from` to `to` (inclusive) of activities that aren't archived, oldest first: for the calendar. */
export async function listOccurrencesBetween(db: SQLiteDatabase, from: CivilDate, to: CivilDate): Promise<ActivityOccurrence[]> {
  const rows = await db.getAllAsync<OccurrenceRow>(
    `SELECT o.* FROM activity_occurrences o JOIN activities a ON a.id = o.activity_id
     WHERE a.is_archived = 0 AND o.occurrence_date BETWEEN ? AND ?
     ORDER BY o.occurrence_date, o.created_at`,
    from,
    to,
  );
  return rows.map(rowToOccurrence);
}

/** Its logs go with it (ON DELETE CASCADE). */
export async function deleteActivity(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM activities WHERE id = ?', id);
}

export async function addOccurrence(
  db: SQLiteDatabase,
  activityId: string,
  input: OccurrenceInput,
  now: Date = new Date(),
): Promise<string> {
  return insertOccurrence(db, activityId, cleanOccurrence(input), now.toISOString());
}

export async function updateOccurrence(db: SQLiteDatabase, id: string, input: OccurrenceInput, now: Date = new Date()): Promise<void> {
  const log = cleanOccurrence(input);
  await db.runAsync(
    'UPDATE activity_occurrences SET occurrence_date = ?, note = ?, updated_at = ? WHERE id = ?',
    log.occurrenceDate,
    log.note,
    now.toISOString(),
    id,
  );
}

export async function deleteOccurrence(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM activity_occurrences WHERE id = ?', id);
}
