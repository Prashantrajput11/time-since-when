/**
 * Calendar dates without a time of day ("civil dates"), written as 'YYYY-MM-DD'.
 *
 * Every counter in the app is computed from these. Arithmetic runs on day
 * numbers, never on local timestamps, so daylight-saving changes and time-zone
 * travel can't move a date by one day.
 */

/** A date such as '2026-12-25'. Always zero-padded, so string order is date order. */
export type CivilDate = string;

export interface DateParts {
  year: number;
  /** 1–12 */
  month: number;
  /** 1–31 */
  day: number;
}

/** A calendar span in whole years, months and days. */
export interface Duration {
  years: number;
  months: number;
  days: number;
}

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;
const MONTH_LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  return month === 2 && isLeapYear(year) ? 29 : MONTH_LENGTHS[month - 1];
}

function isValidParts({ year, month, day }: DateParts): boolean {
  return (
    Number.isInteger(year) &&
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    year >= 1 &&
    year <= 9999 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

export function isCivilDate(value: unknown): value is CivilDate {
  if (typeof value !== 'string') return false;
  const match = PATTERN.exec(value);
  return match !== null && isValidParts({ year: +match[1], month: +match[2], day: +match[3] });
}

export function parseDate(date: CivilDate): DateParts {
  const match = PATTERN.exec(date);
  const parts = match && { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  if (!parts || !isValidParts(parts)) throw new RangeError(`Not a valid date: "${date}"`);
  return parts;
}

export function formatDate(parts: DateParts): CivilDate {
  if (!isValidParts(parts)) throw new RangeError(`Not a valid date: ${JSON.stringify(parts)}`);
  const pad = (n: number, width: number) => String(n).padStart(width, '0');
  return `${pad(parts.year, 4)}-${pad(parts.month, 2)}-${pad(parts.day, 2)}`;
}

/** Days since 1970-01-01 (negative before it). */
export function toDayNumber(date: CivilDate): number {
  const { year, month, day } = parseDate(date);
  const utc = new Date(0);
  // setUTCFullYear, unlike Date.UTC, doesn't treat years 0–99 as 1900–1999.
  utc.setUTCFullYear(year, month - 1, day);
  return Math.round(utc.getTime() / MS_PER_DAY);
}

export function fromDayNumber(dayNumber: number): CivilDate {
  const utc = new Date(dayNumber * MS_PER_DAY);
  return formatDate({ year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() });
}

export function addDays(date: CivilDate, days: number): CivilDate {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Whole days from `from` to `to`: positive when `to` is later. */
export function daysBetween(from: CivilDate, to: CivilDate): number {
  return toDayNumber(to) - toDayNumber(from);
}

export function compareDates(a: CivilDate, b: CivilDate): -1 | 0 | 1 {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Moves by whole months, keeping the day of the month where that month has it and
 * using its last day where it doesn't: 31 Jan + 1 month is 28 Feb (29 in leap years).
 *
 * `anchorDay` lets a series return to its original day: a monthly series that
 * started on the 31st is on the 31st again in months that have one.
 */
export function addMonths(date: CivilDate, months: number, anchorDay?: number): CivilDate {
  const { year, month, day } = parseDate(date);
  const index = year * 12 + (month - 1) + months;
  const newYear = Math.floor(index / 12);
  const newMonth = index - newYear * 12 + 1;
  return formatDate({ year: newYear, month: newMonth, day: Math.min(anchorDay ?? day, daysInMonth(newYear, newMonth)) });
}

/** 29 February plus one year is 28 February (see docs/DECISIONS.md). */
export function addYears(date: CivilDate, years: number, anchorDay?: number): CivilDate {
  return addMonths(date, years * 12, anchorDay);
}

/** Today on the device's clock, in its current time zone. */
export function today(now: Date = new Date()): CivilDate {
  return formatDate({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

/**
 * The calendar span from `from` to `to` (which must not be earlier), in whole
 * years, months and days. Month ends follow `addMonths`: 31 Jan to 28 Feb is one month.
 */
export function calendarDifference(from: CivilDate, to: CivilDate): Duration {
  if (compareDates(from, to) > 0) throw new RangeError(`"${from}" is after "${to}"`);
  const a = parseDate(from);
  const b = parseDate(to);
  let months = (b.year - a.year) * 12 + (b.month - a.month);
  if (compareDates(addMonths(from, months), to) > 0) months -= 1;
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    days: daysBetween(addMonths(from, months), to),
  };
}
