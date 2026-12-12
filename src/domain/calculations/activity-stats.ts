import { compareDates, daysBetween, type CivilDate } from './civil-date';
import { isValidRule, occurrenceAt, type RecurrenceRule } from './recurrence';

/** How often an activity should happen, e.g. every 6 months. Separate from logging. */
export type TargetInterval = Pick<RecurrenceRule, 'frequency' | 'interval'>;

export interface ActivityStats {
  count: number;
  lastDate: CivilDate | null;
  /** Null until the activity has been logged once. */
  daysSince: number | null;
  /** Mean days between logs, to one decimal. Null with fewer than two logs. */
  averageIntervalDays: number | null;
  /** When the target interval says it's next due. Null without a target or a log. */
  nextDue: CivilDate | null;
  /** Days until `nextDue`; negative when overdue. */
  dueInDays: number | null;
}

/** What the stats need from an activity's logs: how many, the first and the last. */
export interface LogSummary {
  count: number;
  first: CivilDate | null;
  last: CivilDate | null;
}

export function summarizeLogs(occurrenceDates: readonly CivilDate[]): LogSummary {
  if (occurrenceDates.length === 0) return { count: 0, first: null, last: null };
  const sorted = [...occurrenceDates].sort(compareDates);
  return { count: sorted.length, first: sorted[0], last: sorted[sorted.length - 1] };
}

export const isValidTarget = (target: TargetInterval) => isValidRule({ ...target, endDate: null }, '2000-01-01');

/** Several logs on one day are allowed (docs/DECISIONS.md); each counts. */
export function statsFromSummary(summary: LogSummary, today: CivilDate, target: TargetInterval | null = null): ActivityStats {
  const { count, first, last } = summary;
  if (count === 0 || first === null || last === null) {
    return { count: 0, lastDate: null, daysSince: null, averageIntervalDays: null, nextDue: null, dueInDays: null };
  }
  // The gaps between consecutive logs add up to last − first.
  const average = count > 1 ? daysBetween(first, last) / (count - 1) : null;
  const nextDue = target ? occurrenceAt(last, target, 1) : null;
  return {
    count,
    lastDate: last,
    daysSince: daysBetween(last, today),
    averageIntervalDays: average === null ? null : Math.round(average * 10) / 10,
    nextDue,
    dueInDays: nextDue === null ? null : daysBetween(today, nextDue),
  };
}

export function activityStats(
  occurrenceDates: readonly CivilDate[],
  today: CivilDate,
  target: TargetInterval | null = null,
): ActivityStats {
  return statsFromSummary(summarizeLogs(occurrenceDates), today, target);
}

export interface HistoryEntry<T> {
  item: T;
  /** Days since the log before this one; null for the oldest. */
  daysSincePrevious: number | null;
}

/** Newest first. Same-day logs are ordered by when they were recorded, newest first. */
export function historyWithGaps<T extends { occurrenceDate: CivilDate; createdAt: string }>(items: readonly T[]): HistoryEntry<T>[] {
  const sorted = [...items].sort(
    (a, b) => compareDates(b.occurrenceDate, a.occurrenceDate) || (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0),
  );
  return sorted.map((item, i) => ({
    item,
    daysSincePrevious: i + 1 < sorted.length ? daysBetween(sorted[i + 1].occurrenceDate, item.occurrenceDate) : null,
  }));
}
