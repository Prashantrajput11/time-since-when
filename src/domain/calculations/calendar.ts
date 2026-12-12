import { addMonths, daysInMonth, formatDate, parseDate, toDayNumber, type CivilDate } from './civil-date';

/** 0 is Sunday, 1 is Monday … 6 is Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export function weekday(date: CivilDate): Weekday {
  // 1970-01-01 was a Thursday.
  return ((((toDayNumber(date) + 4) % 7) + 7) % 7) as Weekday;
}

export interface YearMonth {
  year: number;
  /** 1–12 */
  month: number;
}

export function yearMonthOf(date: CivilDate): YearMonth {
  const { year, month } = parseDate(date);
  return { year, month };
}

export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  return yearMonthOf(addMonths(formatDate({ year, month, day: 1 }), delta));
}

/**
 * The month as rows of seven days. Cells before the 1st and after the last day
 * are null, so every row is a full week.
 */
export function monthGrid({ year, month }: YearMonth, weekStartsOn: Weekday): (CivilDate | null)[][] {
  const lead = (weekday(formatDate({ year, month, day: 1 })) - weekStartsOn + 7) % 7;
  const length = daysInMonth(year, month);
  const cellCount = Math.ceil((lead + length) / 7) * 7;
  const weeks: (CivilDate | null)[][] = [];
  for (let cell = 0; cell < cellCount; cell += 1) {
    if (cell % 7 === 0) weeks.push([]);
    const day = cell - lead + 1;
    weeks[weeks.length - 1].push(day >= 1 && day <= length ? formatDate({ year, month, day }) : null);
  }
  return weeks;
}
