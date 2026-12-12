import {
  addDays,
  calendarDifference,
  compareDates,
  daysBetween,
  occurrencesBetween,
  statsFromSummary,
  type CivilDate,
  type RecurrenceRule,
} from '@/domain/calculations';
import type { ActivityOccurrence, DayEvent, IconName, PaletteKey } from '@/domain/models';
import type { ItemKind } from '@/features/common/look';
import { dayUnit, formatCount, formatMilestone, formatRelative } from '@/lib/format-date';
import { capitalise } from '@/lib/text';
import type { ActivityWithLogs } from '@/services/database';

/**
 * How a day is marked: a countdown's date (filled dot), a since day's
 * milestone (ring), a logged activity (filled square) or an activity coming
 * due (open square).
 */
export type MarkerKind = 'countdown' | 'milestone' | 'logged' | 'due';

export const MARKER_ORDER: readonly MarkerKind[] = ['countdown', 'milestone', 'due', 'logged'];

export interface CalendarEntry {
  key: string;
  marker: MarkerKind;
  source: 'event' | 'activity';
  /** The event's or activity's id. */
  id: string;
  title: string;
  itemKind: ItemKind;
  categoryId: string | null;
  icon: IconName | null;
  colour: PaletteKey | null;
  /** 'In 14 days', '1 year · 2,200 days', 'Logged twice · Trim only', 'Due in 3 days'. */
  detail: string;
}

const YEARLY: RecurrenceRule = { frequency: 'yearly', interval: 1, endDate: null };


/** 'Logged', 'Logged twice', 'Logged 3 times'. */
function loggedText(count: number): string {
  if (count === 1) return 'Logged';
  if (count === 2) return 'Logged twice';
  return `Logged ${formatCount(count)} times`;
}

/** The days in `from`…`to` worth marking for one since day, with what each marks. */
function milestones(event: DayEvent, from: CivilDate, to: CivilDate): Map<CivilDate, string[]> {
  const found = new Map<CivilDate, string[]>();
  const add = (date: CivilDate, label: string) => found.set(date, [...(found.get(date) ?? []), label]);
  const start = event.eventDate;
  if (compareDates(start, from) >= 0 && compareDates(start, to) <= 0) add(start, 'Day one');
  // Anniversaries, or the event's own repeat (every month, say), after the day itself.
  const afterStart = compareDates(from, start) > 0 ? from : addDays(start, 1);
  for (const date of occurrencesBetween(start, event.recurrence ?? YEARLY, afterStart, to)) {
    add(date, formatMilestone(calendarDifference(start, date)));
  }
  // Every hundredth day.
  for (let n = Math.max(1, Math.ceil(daysBetween(start, from) / 100)); ; n += 1) {
    const date = addDays(start, n * 100);
    if (compareDates(date, to) > 0) break;
    add(date, `${formatCount(n * 100)} ${dayUnit(n * 100)}`);
  }
  return found;
}

/**
 * Everything to mark between `from` and `to` (both inclusive), by day: each
 * countdown's date (every repeat of it), since days' milestones, logged
 * activities and when activities next come due. Several entries for one item
 * on one day become one.
 */
export function calendarEntries(
  events: readonly DayEvent[],
  activities: readonly ActivityWithLogs[],
  logs: readonly ActivityOccurrence[],
  from: CivilDate,
  to: CivilDate,
  today: CivilDate,
): Map<CivilDate, CalendarEntry[]> {
  const byDay = new Map<CivilDate, CalendarEntry[]>();
  const add = (date: CivilDate, entry: CalendarEntry) => byDay.set(date, [...(byDay.get(date) ?? []), entry]);

  for (const event of events) {
    const base = {
      source: 'event',
      id: event.id,
      title: event.title,
      itemKind: event.type,
      categoryId: event.categoryId,
      icon: event.icon,
      colour: event.colour,
    } as const;
    if (event.type === 'countdown') {
      for (const date of occurrencesBetween(event.eventDate, event.recurrence, from, to)) {
        add(date, { ...base, key: `countdown:${event.id}:${date}`, marker: 'countdown', detail: capitalise(formatRelative(daysBetween(today, date))) });
      }
    } else {
      for (const [date, labels] of milestones(event, from, to)) {
        add(date, { ...base, key: `milestone:${event.id}:${date}`, marker: 'milestone', detail: labels.join(' · ') });
      }
    }
  }

  const activityById = new Map(activities.map((entry) => [entry.activity.id, entry.activity]));
  const logGroups = new Map<string, ActivityOccurrence[]>();
  for (const log of logs) {
    if (compareDates(log.occurrenceDate, from) < 0 || compareDates(log.occurrenceDate, to) > 0) continue;
    const key = `${log.activityId}:${log.occurrenceDate}`;
    logGroups.set(key, [...(logGroups.get(key) ?? []), log]);
  }
  for (const [key, group] of logGroups) {
    const activity = activityById.get(group[0].activityId);
    if (!activity) continue;
    const note = group.length === 1 ? group[0].note : null;
    add(group[0].occurrenceDate, {
      key: `logged:${key}`,
      marker: 'logged',
      source: 'activity',
      id: activity.id,
      title: activity.title,
      itemKind: 'activity',
      categoryId: activity.categoryId,
      icon: activity.icon,
      colour: activity.colour,
      detail: note ? `${loggedText(group.length)} · ${note}` : loggedText(group.length),
    });
  }

  for (const { activity, logs: summary } of activities) {
    const { nextDue, dueInDays } = statsFromSummary(summary, today, activity.targetInterval);
    if (nextDue === null || dueInDays === null || compareDates(nextDue, from) < 0 || compareDates(nextDue, to) > 0) continue;
    add(nextDue, {
      key: `due:${activity.id}:${nextDue}`,
      marker: 'due',
      source: 'activity',
      id: activity.id,
      title: activity.title,
      itemKind: 'activity',
      categoryId: activity.categoryId,
      icon: activity.icon,
      colour: activity.colour,
      detail: dueInDays < 0 ? `Was due ${formatRelative(dueInDays)}` : dueInDays === 0 ? 'Due today' : `Due ${formatRelative(dueInDays)}`,
    });
  }

  for (const entries of byDay.values()) {
    entries.sort(
      (a, b) =>
        MARKER_ORDER.indexOf(a.marker) - MARKER_ORDER.indexOf(b.marker) ||
        a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
    );
  }
  return byDay;
}

/** Which kinds of marker a day has, in a fixed order. */
export function markersOf(entries: readonly CalendarEntry[] | undefined): MarkerKind[] {
  if (!entries) return [];
  return MARKER_ORDER.filter((marker) => entries.some((entry) => entry.marker === marker));
}

/** How many entries of each kind, for the legend. */
export function countMarkers(byDay: ReadonlyMap<CivilDate, readonly CalendarEntry[]>): Record<MarkerKind, number> {
  const counts: Record<MarkerKind, number> = { countdown: 0, milestone: 0, logged: 0, due: 0 };
  for (const entries of byDay.values()) for (const entry of entries) counts[entry.marker] += 1;
  return counts;
}
