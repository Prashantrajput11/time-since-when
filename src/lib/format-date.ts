import { parseDate, type CivilDate, type Duration, type Frequency, type Weekday, type YearMonth } from '@/domain/calculations';

/** Noon, so no time-zone shift can move it to another day. */
function toLocalDate(date: CivilDate): Date {
  const { year, month, day } = parseDate(date);
  const local = new Date(year, month - 1, day, 12);
  local.setFullYear(year);
  return local;
}

const format = (date: CivilDate, options: Intl.DateTimeFormatOptions) => toLocalDate(date).toLocaleDateString(undefined, options);

/** 'Friday' */
export const formatWeekday = (date: CivilDate) => format(date, { weekday: 'long' });

/** 'December' */
export const formatMonthName = (date: CivilDate) => format(date, { month: 'long' });

/** 'Friday, 11 December' (order and words follow the device locale). */
export const formatLongDate = (date: CivilDate) => format(date, { weekday: 'long', day: 'numeric', month: 'long' });

/** 'Friday, 25 December 2026' */
export const formatLongDateWithYear = (date: CivilDate) =>
  format(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** 'Fri, 25 Dec' */
export const formatShortDate = (date: CivilDate) => format(date, { weekday: 'short', day: 'numeric', month: 'short' });

/** 'Fri, 25 Dec', with the year when it isn't `today`'s: 'Sat, 22 Jan 2028'. */
export const formatShortDateFrom = (date: CivilDate, today: CivilDate) =>
  parseDate(date).year === parseDate(today).year
    ? formatShortDate(date)
    : format(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** '14 Feb 2020' */
export const formatFullDate = (date: CivilDate) => format(date, { day: 'numeric', month: 'short', year: 'numeric' });

/** 'December' and '2026' for a month. */
export function formatMonthParts({ year, month }: YearMonth): { month: string; year: string } {
  const date = new Date(year, month - 1, 1, 12);
  return { month: date.toLocaleDateString(undefined, { month: 'long' }), year: String(year) };
}

/** Single-letter and full weekday names, starting on `weekStartsOn`. */
export function weekdayNames(weekStartsOn: Weekday): { short: string; long: string }[] {
  // 2026-01-04 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(2026, 0, 4 + ((weekStartsOn + i) % 7), 12);
    return {
      short: date.toLocaleDateString(undefined, { weekday: 'narrow' }),
      long: date.toLocaleDateString(undefined, { weekday: 'long' }),
    };
  });
}

/** '2,492' */
export const formatCount = (n: number) => n.toLocaleString();

/** '6y 9m 27d', leaving out leading zero parts: '3m 2d', '5d'. */
export function formatDurationShort({ years, months, days }: Duration): string {
  const parts = [years && `${years}y`, (years || months) && `${months}m`, `${days}d`].filter(Boolean);
  return parts.join(' ');
}

/** 'day' or 'days'. */
export const dayUnit = (n: number) => (Math.abs(n) === 1 ? 'day' : 'days');

const plural = (n: number, one: string, many: string) => `${formatCount(n)} ${Math.abs(n) === 1 ? one : many}`;

/** '6 years, 9 months, 27 days', leaving out leading zero parts: '1 month, 3 days', '14 days'. */
export function formatDurationLong({ years, months, days }: Duration): string {
  const parts: string[] = [];
  if (years) parts.push(plural(years, 'year', 'years'));
  if (years || months) parts.push(plural(months, 'month', 'months'));
  parts.push(plural(days, 'day', 'days'));
  return parts.join(', ');
}

/** '1 year', '6 months', '1 year, 6 months': only the parts that aren't zero, for milestones. */
export function formatMilestone({ years, months, days }: Duration): string {
  const parts: string[] = [];
  if (years) parts.push(plural(years, 'year', 'years'));
  if (months) parts.push(plural(months, 'month', 'months'));
  if (days || parts.length === 0) parts.push(plural(days, 'day', 'days'));
  return parts.join(', ');
}

/** '9:00 AM' or '09:00', as the phone shows times, from 'HH:mm'. */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** '2 weeks, 3 days', '2 weeks', '5 days'. */
export function formatWeeks(weeks: number, days: number): string {
  if (!weeks) return plural(days, 'day', 'days');
  return days ? `${plural(weeks, 'week', 'weeks')}, ${plural(days, 'day', 'days')}` : plural(weeks, 'week', 'weeks');
}

/** 'today', 'tomorrow', 'in 14 days', 'yesterday', '10 days ago'. */
export function formatRelative(daysFromToday: number): string {
  if (daysFromToday === 0) return 'today';
  if (daysFromToday === 1) return 'tomorrow';
  if (daysFromToday === -1) return 'yesterday';
  return daysFromToday > 0 ? `in ${plural(daysFromToday, 'day', 'days')}` : `${plural(-daysFromToday, 'day', 'days')} ago`;
}

const FREQUENCY_WORDS: Record<Frequency, [one: string, many: string]> = {
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
};

/** 'Every year', 'Every 6 months'. */
export function formatInterval({ frequency, interval }: { frequency: Frequency; interval: number }): string {
  const [one, many] = FREQUENCY_WORDS[frequency];
  return interval === 1 ? `Every ${one}` : `Every ${formatCount(interval)} ${many}`;
}
