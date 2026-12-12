import { addDays, calendarDifference, compareDates, daysBetween, type CivilDate, type Duration } from './civil-date';
import { nextOccurrence, previousOccurrence, type RecurrenceRule } from './recurrence';

/**
 * What a countdown shows today. It never goes negative: once a one-off date
 * (or the last date of an ended series) has passed, it is 'done'.
 */
export type CountdownState =
  | { kind: 'upcoming'; daysLeft: number; target: CivilDate }
  | { kind: 'today'; target: CivilDate }
  | { kind: 'done'; daysAgo: number; target: CivilDate };

export function countdownState(eventDate: CivilDate, rule: RecurrenceRule | null, today: CivilDate): CountdownState {
  const next = nextOccurrence(eventDate, rule, today);
  if (next === null) {
    const last = previousOccurrence(eventDate, rule, today) ?? eventDate;
    return { kind: 'done', daysAgo: daysBetween(last, today), target: last };
  }
  const daysLeft = daysBetween(today, next);
  return daysLeft === 0 ? { kind: 'today', target: next } : { kind: 'upcoming', daysLeft, target: next };
}

/** What a "since" (count-up) event shows today. */
export type SinceState =
  | {
      kind: 'elapsed';
      days: number;
      duration: Duration;
      /** Next repeat of the date (e.g. an anniversary), when the event repeats. */
      nextRepeat: CivilDate | null;
    }
  /** The date is still ahead. Creation should prevent this, but stored data may not. */
  | { kind: 'notYet'; daysUntil: number };

export function sinceState(eventDate: CivilDate, rule: RecurrenceRule | null, today: CivilDate): SinceState {
  const days = daysBetween(eventDate, today);
  if (days < 0) return { kind: 'notYet', daysUntil: -days };
  // The event date itself is not a repeat of it, so look from the day after it at the earliest.
  const from = compareDates(today, eventDate) > 0 ? today : addDays(eventDate, 1);
  return {
    kind: 'elapsed',
    days,
    duration: calendarDifference(eventDate, today),
    nextRepeat: rule ? nextOccurrence(eventDate, rule, from) : null,
  };
}

/** A span of days, also as weeks + days and as years/months/days (for detail screens). */
export interface SpanBreakdown {
  totalDays: number;
  weeks: number;
  weekDays: number;
  duration: Duration;
}

export function spanBreakdown(from: CivilDate, to: CivilDate): SpanBreakdown {
  const [start, end] = compareDates(from, to) <= 0 ? [from, to] : [to, from];
  const totalDays = daysBetween(start, end);
  return {
    totalDays,
    weeks: Math.floor(totalDays / 7),
    weekDays: totalDays % 7,
    duration: calendarDifference(start, end),
  };
}

/**
 * How much of the wait has passed, from 0 to 1, counting from the day the
 * countdown was created. Null when that gives no meaningful span.
 */
export function countdownProgress(createdOn: CivilDate, target: CivilDate, today: CivilDate): number | null {
  const total = daysBetween(createdOn, target);
  if (total <= 0) return null;
  return Math.min(1, Math.max(0, daysBetween(createdOn, today) / total));
}
