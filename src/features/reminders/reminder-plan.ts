import {
  addDays,
  calendarDifference,
  compareDates,
  daysBetween,
  occurrenceAt,
  occurrencesBetween,
  type CivilDate,
  type RecurrenceRule,
  type TargetInterval,
} from '@/domain/calculations';
import type { DayEvent, EventType, ReminderSettings } from '@/domain/models';
import { formatFullDate, formatMilestone, formatRelative, formatShortDate } from '@/lib/format-date';
import type { ActivityWithLogs } from '@/services/database';

/** The choices the forms offer, in days before the date. */
export const REMINDER_OFFSETS = [0, 1, 3, 7, 14, 30] as const;
const MAX_OFFSET_DAYS = 365;

/** How far ahead reminders are scheduled. Every yearly date falls inside it. */
const HORIZON_DAYS = 400;
/** Per item, so a daily countdown can't crowd out everything else. */
const PER_ITEM = 6;
/** In all. iOS keeps only 64 pending; Android allows a few hundred. */
const TOTAL = 60;

export interface EventReminderSource {
  kind: EventType;
  id: string;
  title: string;
  eventDate: CivilDate;
  recurrence: RecurrenceRule | null;
  reminders: ReminderSettings | null;
}

export interface ActivityReminderSource {
  kind: 'activity';
  id: string;
  title: string;
  targetInterval: TargetInterval | null;
  /** The latest log, or null before the first. */
  lastDone: CivilDate | null;
  reminders: ReminderSettings | null;
}

/** What reminders need to know about a countdown, since day or activity. */
export type ReminderSource = EventReminderSource | ActivityReminderSource;

export const eventSource = (event: DayEvent): ReminderSource => ({
  kind: event.type,
  id: event.id,
  title: event.title,
  eventDate: event.eventDate,
  recurrence: event.recurrence,
  reminders: event.reminders,
});

export const activitySource = ({ activity, logs }: ActivityWithLogs): ReminderSource => ({
  kind: 'activity',
  id: activity.id,
  title: activity.title,
  targetInterval: activity.targetInterval,
  lastDone: logs.last,
  reminders: activity.reminders,
});

export interface PlannedReminder {
  /** Stable for the same reminder with the same words, so scheduling twice changes nothing. */
  identifier: string;
  /** Local day and time it fires. */
  date: CivilDate;
  time: string;
  title: string;
  body: string;
  /** What a tap opens. */
  target: { kind: 'event' | 'activity'; id: string };
}

export interface PlanClock {
  today: CivilDate;
  /** The local time now, 'HH:mm'. A reminder due at this minute has passed. */
  now: string;
}

/** Why an item can't have reminders, or null when it can. */
export function reminderBlocker(source: ReminderSource): string | null {
  if (source.kind === 'since' && !source.recurrence) return 'Turn on Repeats to be reminded of each anniversary.';
  if (source.kind === 'activity' && !source.targetInterval) return 'Set a target to be reminded when it’s due.';
  return null;
}

/** The dates reminders count back from: each repeat of a countdown, each anniversary, or when an activity is due. */
function anchors(source: ReminderSource, from: CivilDate, to: CivilDate): CivilDate[] {
  switch (source.kind) {
    case 'countdown':
      return occurrencesBetween(source.eventDate, source.recurrence, from, to, PER_ITEM * REMINDER_OFFSETS.length);
    case 'since': {
      if (!source.recurrence) return [];
      // The start itself isn't an anniversary.
      const after = compareDates(from, source.eventDate) > 0 ? from : addDays(source.eventDate, 1);
      return occurrencesBetween(source.eventDate, source.recurrence, after, to, PER_ITEM * REMINDER_OFFSETS.length);
    }
    case 'activity': {
      if (!source.targetInterval || !source.lastDone) return [];
      const due = occurrenceAt(source.lastDone, source.targetInterval, 1);
      return compareDates(due, from) >= 0 && compareDates(due, to) <= 0 ? [due] : [];
    }
  }
}

/** When: 'today', 'tomorrow', 'in 3 days', counted from the day it fires. */
const whenWord = (offset: number) => (offset === 0 ? 'today' : formatRelative(offset));

function words(source: ReminderSource, anchor: CivilDate, offset: number): { title: string; body: string } {
  switch (source.kind) {
    case 'countdown':
      if (offset === 0) return { title: `Today: ${source.title}`, body: 'The day is here.' };
      if (offset === 1) return { title: `Tomorrow: ${source.title}`, body: formatShortDate(anchor) };
      return { title: `${source.title} ${whenWord(offset)}`, body: formatShortDate(anchor) };
    case 'since': {
      const span = formatMilestone(calendarDifference(source.eventDate, anchor));
      return { title: `${source.title}: ${span} ${whenWord(offset)}`, body: `Since ${formatFullDate(source.eventDate)}` };
    }
    case 'activity': {
      const last = source.lastDone ?? anchor;
      const fires = addDays(anchor, -offset);
      return {
        title: `${source.title} is due ${whenWord(offset)}`,
        body: `Last done ${formatFullDate(last)}, ${formatRelative(-daysBetween(last, fires))}`,
      };
    }
  }
}

/** A short fingerprint of the words, so renaming an item replaces its scheduled reminders. */
function fingerprint(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

const compareReminders = (a: PlannedReminder, b: PlannedReminder) =>
  compareDates(a.date, b.date) || a.time.localeCompare(b.time) || a.title.localeCompare(b.title);

/** The reminders one item should have from now on, soonest first. */
export function remindersFor(source: ReminderSource, clock: PlanClock, limit = PER_ITEM): PlannedReminder[] {
  const settings = source.reminders;
  if (!settings || settings.offsetsDays.length === 0 || reminderBlocker(source)) return [];
  const last = addDays(clock.today, HORIZON_DAYS);
  const offsets = [...new Set(settings.offsetsDays)].filter((n) => n >= 0 && n <= MAX_OFFSET_DAYS);
  const found: PlannedReminder[] = [];
  for (const anchor of anchors(source, clock.today, addDays(last, MAX_OFFSET_DAYS))) {
    for (const offset of offsets) {
      const date = addDays(anchor, -offset);
      const order = compareDates(date, clock.today);
      if (order < 0 || (order === 0 && settings.time <= clock.now) || compareDates(date, last) > 0) continue;
      const { title, body } = words(source, anchor, offset);
      const target = { kind: source.kind === 'activity' ? 'activity' : 'event', id: source.id } as const;
      found.push({
        identifier: `reminder:${target.kind}:${source.id}:${date}T${settings.time}:${fingerprint(title + body)}`,
        date,
        time: settings.time,
        title,
        body,
        target,
      });
    }
  }
  return found.sort(compareReminders).slice(0, limit);
}

/** Every reminder to schedule now, soonest first, within the limits above. */
export function planReminders(sources: readonly ReminderSource[], clock: PlanClock): PlannedReminder[] {
  return sources
    .flatMap((source) => remindersFor(source, clock))
    .sort(compareReminders)
    .slice(0, TOTAL);
}

/** When one choice of days, such as '1 day before', next reminds. */
export interface ReminderDay {
  offset: number;
  /** The day it next fires, or null when it won't. */
  date: CivilDate | null;
  /** 'passed': every day it could have come has gone. 'waiting': an activity not logged yet, so nothing is due. */
  state: 'coming' | 'passed' | 'waiting';
}

/**
 * For each choice of days, when its next reminder comes at `time`: what the form
 * shows. Soonest first, then the ones that won't come, earliest choice first.
 */
export function reminderDays(source: ReminderSource, offsets: readonly number[], time: string, clock: PlanClock): ReminderDay[] {
  const waiting = source.kind === 'activity' && !source.lastDone;
  const days = [...new Set(offsets)].map((offset): ReminderDay => {
    if (waiting) return { offset, date: null, state: 'waiting' };
    const next = remindersFor({ ...source, reminders: { offsetsDays: [offset], time } }, clock, 1)[0];
    return next ? { offset, date: next.date, state: 'coming' } : { offset, date: null, state: 'passed' };
  });
  return days.sort((a, b) => {
    if (a.date && b.date) return compareDates(a.date, b.date) || b.offset - a.offset;
    if (a.date || b.date) return a.date ? -1 : 1;
    return b.offset - a.offset;
  });
}

/** 'On the day', '1 day before', '1 week before', '30 days before'. */
export function offsetLabel(days: number): string {
  if (days === 0) return 'On the day';
  if (days % 7 === 0 && days <= 28) return days === 7 ? '1 week before' : `${days / 7} weeks before`;
  return days === 1 ? '1 day before' : `${days} days before`;
}

/** 'On the day and 1 week before', 'On the day, 1 day before and 1 week before'. */
export function describeOffsets(offsets: readonly number[]): string {
  const labels = [...new Set(offsets)].sort((a, b) => a - b).map((days, i) => {
    const label = offsetLabel(days);
    return i === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1);
  });
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/** The local time now, 'HH:mm'. */
export function timeNow(now: Date = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
