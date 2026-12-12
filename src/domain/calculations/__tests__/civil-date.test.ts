import {
  addDays,
  addMonths,
  addYears,
  calendarDifference,
  compareDates,
  daysBetween,
  daysInMonth,
  formatDate,
  fromDayNumber,
  isCivilDate,
  isLeapYear,
  parseDate,
  toDayNumber,
  today,
} from '../civil-date';

describe('leap years and month lengths', () => {
  it.each([
    [2024, true],
    [2026, false],
    [1900, false],
    [2000, true],
    [2100, false],
  ])('isLeapYear(%i) is %s', (year, expected) => {
    expect(isLeapYear(year)).toBe(expected);
  });

  it('knows month lengths', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
});

describe('parsing and formatting', () => {
  it('accepts only real, zero-padded dates', () => {
    expect(isCivilDate('2024-02-29')).toBe(true);
    expect(isCivilDate('2026-02-29')).toBe(false);
    expect(isCivilDate('2026-13-01')).toBe(false);
    expect(isCivilDate('2026-04-31')).toBe(false);
    expect(isCivilDate('2026-1-01')).toBe(false);
    expect(isCivilDate('2026-01-01T00:00')).toBe(false);
    expect(isCivilDate(20260101)).toBe(false);
  });

  it('round-trips parts', () => {
    expect(parseDate('2026-12-11')).toEqual({ year: 2026, month: 12, day: 11 });
    expect(formatDate({ year: 2026, month: 3, day: 7 })).toBe('2026-03-07');
    expect(formatDate({ year: 50, month: 1, day: 1 })).toBe('0050-01-01');
  });

  it('rejects invalid input', () => {
    expect(() => parseDate('2026-02-30')).toThrow(RangeError);
    expect(() => formatDate({ year: 2026, month: 0, day: 1 })).toThrow(RangeError);
  });

  it('orders dates', () => {
    expect(compareDates('2026-01-02', '2026-01-10')).toBe(-1);
    expect(compareDates('2026-01-10', '2026-01-10')).toBe(0);
    expect(compareDates('2027-01-01', '2026-12-31')).toBe(1);
  });
});

describe('day numbers', () => {
  it('counts from 1970-01-01', () => {
    expect(toDayNumber('1970-01-01')).toBe(0);
    expect(toDayNumber('1970-01-02')).toBe(1);
    expect(toDayNumber('1969-12-31')).toBe(-1);
  });

  it.each(['0050-03-01', '1900-02-28', '2000-02-29', '2026-12-11', '9999-12-31'])('round-trips %s', (date) => {
    expect(fromDayNumber(toDayNumber(date))).toBe(date);
  });
});

describe('addDays and daysBetween', () => {
  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts whole days', () => {
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
    expect(daysBetween('2024-01-01', '2025-01-01')).toBe(366);
    expect(daysBetween('2026-12-25', '2026-12-11')).toBe(-14);
  });

  it('is not moved by daylight-saving changes', () => {
    // Europe and North America change clocks in late March and late October.
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  });
});

describe('addMonths and addYears', () => {
  it('keeps the day of the month where it exists', () => {
    expect(addMonths('2026-11-15', 2)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('uses the last day of shorter months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2026-05-31', 1)).toBe('2026-06-30');
  });

  it('returns to the anchor day when the month has it', () => {
    expect(addMonths('2026-02-28', 1, 31)).toBe('2026-03-31');
  });

  it('moves 29 February to 28 February in common years', () => {
    expect(addYears('2024-02-29', 1)).toBe('2025-02-28');
    expect(addYears('2024-02-29', 4)).toBe('2028-02-29');
  });
});

describe('today', () => {
  it('uses the local calendar day', () => {
    expect(today(new Date(2026, 11, 11, 0, 5))).toBe('2026-12-11');
    expect(today(new Date(2026, 11, 11, 23, 55))).toBe('2026-12-11');
  });
});

describe('calendarDifference', () => {
  it('splits into years, months and days', () => {
    expect(calendarDifference('2020-05-10', '2026-12-11')).toEqual({ years: 6, months: 7, days: 1 });
    expect(calendarDifference('2026-01-20', '2026-03-05')).toEqual({ years: 0, months: 1, days: 13 });
    expect(calendarDifference('2026-12-11', '2026-12-11')).toEqual({ years: 0, months: 0, days: 0 });
  });

  it('treats month ends the way addMonths does', () => {
    expect(calendarDifference('2026-01-31', '2026-02-28')).toEqual({ years: 0, months: 1, days: 0 });
    expect(calendarDifference('2024-02-29', '2025-02-28')).toEqual({ years: 1, months: 0, days: 0 });
  });

  it('refuses a reversed range', () => {
    expect(() => calendarDifference('2026-12-12', '2026-12-11')).toThrow(RangeError);
  });
});
