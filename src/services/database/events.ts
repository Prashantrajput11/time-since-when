import type { SQLiteDatabase } from 'expo-sqlite';

import { isCivilDate, isValidRule, type RecurrenceRule } from '@/domain/calculations';
import type { DayEvent, EventType } from '@/domain/models';

import { ActiveLimitError, limitParams, UNDER_LIMIT_SQL } from './active-limit';
import { newId } from './ids';
import { isPaletteKey, parseJson, parseReminders } from './parse';

export interface EventRow {
  id: string;
  title: string;
  type: string;
  category_id: string | null;
  event_date: string;
  icon: string | null;
  colour: string | null;
  cover_image_uri: string | null;
  recurrence_rule: string | null;
  reminder_settings: string | null;
  is_favourite: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

/** Everything the user edits. Ids, timestamps and archiving are handled here. */
export type EventInput = Omit<DayEvent, 'id' | 'isArchived' | 'createdAt' | 'updatedAt'>;

/** A stored rule that is unreadable or invalid becomes "no repeat" rather than crashing the list. */
function parseRecurrence(value: string | null, start: string): RecurrenceRule | null {
  const parsed = parseJson(value) as Partial<RecurrenceRule> | null;
  if (!parsed || typeof parsed !== 'object') return null;
  const rule: RecurrenceRule = {
    frequency: parsed.frequency as RecurrenceRule['frequency'],
    interval: Number(parsed.interval),
    endDate: parsed.endDate ?? null,
  };
  return isValidRule(rule, start) ? rule : null;
}

export function rowToEvent(row: EventRow): DayEvent {
  return {
    id: row.id,
    title: row.title,
    type: (row.type === 'since' ? 'since' : 'countdown') satisfies EventType,
    categoryId: row.category_id,
    eventDate: row.event_date,
    icon: row.icon,
    colour: isPaletteKey(row.colour) ? row.colour : null,
    coverImageUri: row.cover_image_uri,
    recurrence: parseRecurrence(row.recurrence_rule, row.event_date),
    reminders: parseReminders(row.reminder_settings),
    isFavourite: row.is_favourite === 1,
    isArchived: row.is_archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The user-editable part of a stored event, e.g. to duplicate it. */
export function toEventInput(event: DayEvent): EventInput {
  const { id: _id, isArchived: _archived, createdAt: _created, updatedAt: _updated, ...input } = event;
  return input;
}

function checkInput(input: EventInput) {
  if (!input.title.trim()) throw new Error('An event needs a name.');
  if (!isCivilDate(input.eventDate)) throw new Error(`Not a valid date: ${input.eventDate}`);
  if (input.recurrence && !isValidRule(input.recurrence, input.eventDate)) throw new Error('Not a valid repeat rule.');
}

export const ruleJson = (rule: RecurrenceRule | null) =>
  rule ? JSON.stringify({ frequency: rule.frequency, interval: rule.interval, endDate: rule.endDate ?? null }) : null;

/** Events that aren't archived, in no particular order (sorting is a view concern). */
export async function listEvents(db: SQLiteDatabase): Promise<DayEvent[]> {
  const rows = await db.getAllAsync<EventRow>('SELECT * FROM events WHERE is_archived = 0');
  return rows.map(rowToEvent);
}

export async function getEvent(db: SQLiteDatabase, id: string): Promise<DayEvent | null> {
  const row = await db.getFirstAsync<EventRow>('SELECT * FROM events WHERE id = ?', id);
  return row ? rowToEvent(row) : null;
}

/** Throws `ActiveLimitError`, saving nothing, when there are already `activeLimit` active items. */
export async function createEvent(
  db: SQLiteDatabase,
  input: EventInput,
  now: Date = new Date(),
  activeLimit: number | null = null,
): Promise<string> {
  checkInput(input);
  const id = newId();
  const timestamp = now.toISOString();
  const result = await db.runAsync(
    `INSERT INTO events (id, title, type, category_id, event_date, icon, colour, cover_image_uri,
       recurrence_rule, reminder_settings, is_favourite, is_archived, created_at, updated_at)
     SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ? WHERE ${UNDER_LIMIT_SQL}`,
    id,
    input.title.trim(),
    input.type,
    input.categoryId,
    input.eventDate,
    input.icon,
    input.colour,
    input.coverImageUri,
    ruleJson(input.recurrence),
    input.reminders ? JSON.stringify(input.reminders) : null,
    input.isFavourite ? 1 : 0,
    timestamp,
    timestamp,
    ...limitParams(activeLimit),
  );
  if (result.changes === 0 && activeLimit !== null) throw new ActiveLimitError(activeLimit);
  return id;
}

export async function updateEvent(db: SQLiteDatabase, id: string, input: EventInput, now: Date = new Date()): Promise<void> {
  checkInput(input);
  await db.runAsync(
    `UPDATE events SET title = ?, type = ?, category_id = ?, event_date = ?, icon = ?, colour = ?,
       cover_image_uri = ?, recurrence_rule = ?, reminder_settings = ?, is_favourite = ?, updated_at = ?
     WHERE id = ?`,
    input.title.trim(),
    input.type,
    input.categoryId,
    input.eventDate,
    input.icon,
    input.colour,
    input.coverImageUri,
    ruleJson(input.recurrence),
    input.reminders ? JSON.stringify(input.reminders) : null,
    input.isFavourite ? 1 : 0,
    now.toISOString(),
    id,
  );
}

export async function setEventFavourite(db: SQLiteDatabase, id: string, isFavourite: boolean, now: Date = new Date()) {
  await db.runAsync('UPDATE events SET is_favourite = ?, updated_at = ? WHERE id = ?', isFavourite ? 1 : 0, now.toISOString(), id);
}

/**
 * Archived events leave Home, the calendar and search, and come back with
 * `archived = false`, which throws `ActiveLimitError`, changing nothing, when
 * there are already `activeLimit` active items.
 */
export async function setEventArchived(db: SQLiteDatabase, id: string, archived: boolean, now: Date = new Date(), activeLimit: number | null = null) {
  if (archived) {
    await db.runAsync('UPDATE events SET is_archived = 1, updated_at = ? WHERE id = ?', now.toISOString(), id);
    return;
  }
  const result = await db.runAsync(
    `UPDATE events SET is_archived = 0, updated_at = ? WHERE id = ? AND (is_archived = 0 OR ${UNDER_LIMIT_SQL})`,
    now.toISOString(),
    id,
    ...limitParams(activeLimit),
  );
  if (result.changes === 0 && activeLimit !== null && (await getEvent(db, id))) throw new ActiveLimitError(activeLimit);
}

/** Archived events, most recently archived first. */
export async function listArchivedEvents(db: SQLiteDatabase): Promise<DayEvent[]> {
  const rows = await db.getAllAsync<EventRow>('SELECT * FROM events WHERE is_archived = 1 ORDER BY updated_at DESC');
  return rows.map(rowToEvent);
}

export async function deleteEvent(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM events WHERE id = ?', id);
}
