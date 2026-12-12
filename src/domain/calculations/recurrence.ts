import { addDays, addMonths, compareDates, daysBetween, isCivilDate, parseDate, type CivilDate } from './civil-date';

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

/**
 * How an event repeats. The PRD's "custom interval" is an interval above 1,
 * e.g. { frequency: 'monthly', interval: 6 } for a car service every six months.
 */
export interface RecurrenceRule {
  frequency: Frequency;
  /** Repeat every `interval` days/weeks/months/years. Whole number, 1 or more. */
  interval: number;
  /** Last day an occurrence may fall on, inclusive. */
  endDate?: CivilDate | null;
}

export const MAX_INTERVAL = 999;

export function isValidRule(rule: RecurrenceRule, start: CivilDate): boolean {
  return (
    ['daily', 'weekly', 'monthly', 'yearly'].includes(rule.frequency) &&
    Number.isInteger(rule.interval) &&
    rule.interval >= 1 &&
    rule.interval <= MAX_INTERVAL &&
    (rule.endDate == null || (isCivilDate(rule.endDate) && compareDates(rule.endDate, start) >= 0))
  );
}

/**
 * The n-th occurrence (n = 0 is `start`), ignoring the end date. Always counted
 * from `start`, never from the previous occurrence, so a series that began on the
 * 31st doesn't drift to the 28th after February.
 */
export function occurrenceAt(start: CivilDate, rule: Pick<RecurrenceRule, 'frequency' | 'interval'>, n: number): CivilDate {
  const steps = rule.interval * n;
  switch (rule.frequency) {
    case 'daily':
      return addDays(start, steps);
    case 'weekly':
      return addDays(start, steps * 7);
    case 'monthly':
      return addMonths(start, steps);
    case 'yearly':
      return addMonths(start, steps * 12);
  }
}

/** Index of the first occurrence on or after `date`, ignoring the end date. */
function firstIndexOnOrAfter(start: CivilDate, rule: RecurrenceRule, date: CivilDate): number {
  if (compareDates(date, start) <= 0) return 0;
  if (rule.frequency === 'daily' || rule.frequency === 'weekly') {
    const stepDays = rule.interval * (rule.frequency === 'weekly' ? 7 : 1);
    return Math.ceil(daysBetween(start, date) / stepDays);
  }
  // Month-based: estimate from the month difference, then step past any earlier day in the same month.
  const a = parseDate(start);
  const b = parseDate(date);
  const stepMonths = rule.interval * (rule.frequency === 'yearly' ? 12 : 1);
  let n = Math.max(0, Math.floor(((b.year - a.year) * 12 + (b.month - a.month)) / stepMonths));
  while (compareDates(occurrenceAt(start, rule, n), date) < 0) n += 1;
  return n;
}

const isAfterEnd = (date: CivilDate, rule: RecurrenceRule) => rule.endDate != null && compareDates(date, rule.endDate) > 0;

/**
 * The first occurrence on or after `onOrAfter`, or null when there is none
 * (a one-off date already passed, or a series that has ended).
 */
export function nextOccurrence(start: CivilDate, rule: RecurrenceRule | null, onOrAfter: CivilDate): CivilDate | null {
  if (!rule) return compareDates(start, onOrAfter) >= 0 ? start : null;
  const next = occurrenceAt(start, rule, firstIndexOnOrAfter(start, rule, onOrAfter));
  return isAfterEnd(next, rule) ? null : next;
}

/** The last occurrence on or before `onOrBefore`, or null when the first is still ahead. */
export function previousOccurrence(start: CivilDate, rule: RecurrenceRule | null, onOrBefore: CivilDate): CivilDate | null {
  if (compareDates(onOrBefore, start) < 0) return null;
  if (!rule) return start;
  const limit = rule.endDate != null && compareDates(rule.endDate, onOrBefore) < 0 ? rule.endDate : onOrBefore;
  if (compareDates(limit, start) < 0) return null;
  const n = firstIndexOnOrAfter(start, rule, limit);
  const candidate = occurrenceAt(start, rule, n);
  return compareDates(candidate, limit) > 0 ? occurrenceAt(start, rule, n - 1) : candidate;
}

/** Every occurrence from `from` to `to`, both inclusive (for calendar markers). */
export function occurrencesBetween(
  start: CivilDate,
  rule: RecurrenceRule | null,
  from: CivilDate,
  to: CivilDate,
  limit = 500,
): CivilDate[] {
  if (compareDates(from, to) > 0) return [];
  if (!rule) return compareDates(start, from) >= 0 && compareDates(start, to) <= 0 ? [start] : [];
  const found: CivilDate[] = [];
  for (let n = firstIndexOnOrAfter(start, rule, from); found.length < limit; n += 1) {
    const date = occurrenceAt(start, rule, n);
    if (compareDates(date, to) > 0 || isAfterEnd(date, rule)) break;
    found.push(date);
  }
  return found;
}
