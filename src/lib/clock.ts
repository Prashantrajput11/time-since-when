/**
 * Times of day as the time sheet's wheels show them. Times are 'HH:mm' strings,
 * 24-hour, as the reminders store them.
 */

export type Period = 'am' | 'pm';

export interface ClockParts {
  /** 1–12 on a 12-hour clock, 0–23 on a 24-hour one. */
  hour: number;
  minute: number;
  /** Null on a 24-hour clock. */
  period: Period | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Whether this phone's language writes times with AM and PM, as `formatTime` does. */
export function usesTwelveHourClock(): boolean {
  const onePm = new Date(2000, 0, 1, 13, 0).toLocaleTimeString(undefined, { hour: 'numeric' });
  return !onePm.includes('13');
}

/** The hours on the wheel, top to bottom: 12 first on a 12-hour clock, as clocks do. */
export function hourChoices(twelveHour: boolean): number[] {
  return twelveHour ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : Array.from({ length: 24 }, (_, i) => i);
}

export const MINUTE_CHOICES: readonly number[] = Array.from({ length: 60 }, (_, i) => i);

export function toClockParts(time: string, twelveHour: boolean): ClockParts {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const hours = Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 0;
  const minute = Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0;
  if (!twelveHour) return { hour: hours, minute, period: null };
  return { hour: hours % 12 === 0 ? 12 : hours % 12, minute, period: hours < 12 ? 'am' : 'pm' };
}

export function fromClockParts({ hour, minute, period }: ClockParts): string {
  const hours = period === null ? hour : (hour % 12) + (period === 'pm' ? 12 : 0);
  return `${pad(hours)}:${pad(minute)}`;
}

/** Minutes as the wheel writes them: '05'. */
export const formatMinute = pad;
