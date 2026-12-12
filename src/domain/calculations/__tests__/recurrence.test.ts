import { isValidRule, nextOccurrence, occurrenceAt, occurrencesBetween, previousOccurrence, type RecurrenceRule } from '../recurrence';

const monthly: RecurrenceRule = { frequency: 'monthly', interval: 1 };
const yearly: RecurrenceRule = { frequency: 'yearly', interval: 1 };

describe('isValidRule', () => {
  it('accepts whole intervals and end dates on or after the start', () => {
    expect(isValidRule({ frequency: 'weekly', interval: 2 }, '2026-12-01')).toBe(true);
    expect(isValidRule({ ...monthly, endDate: '2026-12-01' }, '2026-12-01')).toBe(true);
  });

  it('rejects bad intervals and early end dates', () => {
    expect(isValidRule({ frequency: 'daily', interval: 0 }, '2026-12-01')).toBe(false);
    expect(isValidRule({ frequency: 'daily', interval: 1.5 }, '2026-12-01')).toBe(false);
    expect(isValidRule({ frequency: 'daily', interval: 1000 }, '2026-12-01')).toBe(false);
    expect(isValidRule({ ...monthly, endDate: '2026-11-30' }, '2026-12-01')).toBe(false);
    expect(isValidRule({ ...monthly, endDate: '2026-02-30' }, '2026-01-01')).toBe(false);
  });
});

describe('occurrenceAt', () => {
  it('counts monthly from the start, so the 31st comes back', () => {
    expect(occurrenceAt('2026-01-31', monthly, 1)).toBe('2026-02-28');
    expect(occurrenceAt('2026-01-31', monthly, 2)).toBe('2026-03-31');
    expect(occurrenceAt('2026-01-31', monthly, 3)).toBe('2026-04-30');
  });

  it('moves a 29 February yearly date to 28 February in common years', () => {
    expect(occurrenceAt('2024-02-29', yearly, 1)).toBe('2025-02-28');
    expect(occurrenceAt('2024-02-29', yearly, 4)).toBe('2028-02-29');
  });

  it('handles custom intervals', () => {
    expect(occurrenceAt('2026-12-01', { frequency: 'weekly', interval: 2 }, 3)).toBe('2027-01-12');
    expect(occurrenceAt('2026-08-15', { frequency: 'monthly', interval: 6 }, 1)).toBe('2027-02-15');
    expect(occurrenceAt('2026-12-01', { frequency: 'daily', interval: 3 }, 4)).toBe('2026-12-13');
  });
});

describe('nextOccurrence', () => {
  it('returns a one-off date until it has passed', () => {
    expect(nextOccurrence('2026-12-25', null, '2026-12-11')).toBe('2026-12-25');
    expect(nextOccurrence('2026-12-11', null, '2026-12-11')).toBe('2026-12-11');
    expect(nextOccurrence('2026-12-01', null, '2026-12-11')).toBeNull();
  });

  it('finds the next birthday', () => {
    expect(nextOccurrence('1990-06-15', yearly, '2026-12-11')).toBe('2027-06-15');
    expect(nextOccurrence('1990-06-15', yearly, '2026-06-15')).toBe('2026-06-15');
  });

  it('returns the start while it is still ahead', () => {
    expect(nextOccurrence('2027-03-01', yearly, '2026-12-11')).toBe('2027-03-01');
  });

  it('follows month ends', () => {
    expect(nextOccurrence('2026-01-31', monthly, '2026-02-10')).toBe('2026-02-28');
    expect(nextOccurrence('2026-01-31', monthly, '2026-03-01')).toBe('2026-03-31');
  });

  it('steps by the interval', () => {
    expect(nextOccurrence('2026-12-01', { frequency: 'daily', interval: 3 }, '2026-12-11')).toBe('2026-12-13');
    expect(nextOccurrence('2026-12-01', { frequency: 'daily', interval: 3 }, '2026-12-10')).toBe('2026-12-10');
    expect(nextOccurrence('2025-12-11', { frequency: 'yearly', interval: 2 }, '2026-12-11')).toBe('2027-12-11');
  });

  it('stops at the end date, which is inclusive', () => {
    const rule = { ...monthly, endDate: '2026-04-15' };
    expect(nextOccurrence('2026-01-15', rule, '2026-04-15')).toBe('2026-04-15');
    expect(nextOccurrence('2026-01-15', rule, '2026-04-16')).toBeNull();
  });
});

describe('previousOccurrence', () => {
  it('finds the last date on or before the given day', () => {
    expect(previousOccurrence('2026-01-31', monthly, '2026-03-30')).toBe('2026-02-28');
    expect(previousOccurrence('2026-01-31', monthly, '2026-03-31')).toBe('2026-03-31');
  });

  it('stops at the end date', () => {
    expect(previousOccurrence('2026-01-15', { ...monthly, endDate: '2026-04-20' }, '2026-12-11')).toBe('2026-04-15');
  });

  it('returns null before the start', () => {
    expect(previousOccurrence('2026-12-25', monthly, '2026-12-11')).toBeNull();
    expect(previousOccurrence('2026-12-25', null, '2026-12-11')).toBeNull();
  });

  it('returns a one-off date once it has come', () => {
    expect(previousOccurrence('2026-12-01', null, '2026-12-11')).toBe('2026-12-01');
  });
});

describe('occurrencesBetween', () => {
  const weekly: RecurrenceRule = { frequency: 'weekly', interval: 1 };

  it('lists every date in the range', () => {
    expect(occurrencesBetween('2026-12-02', weekly, '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-02',
      '2026-12-09',
      '2026-12-16',
      '2026-12-23',
      '2026-12-30',
    ]);
  });

  it('respects the end date', () => {
    expect(occurrencesBetween('2026-12-02', { ...weekly, endDate: '2026-12-20' }, '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-02',
      '2026-12-09',
      '2026-12-16',
    ]);
  });

  it('handles one-off dates', () => {
    expect(occurrencesBetween('2026-12-25', null, '2026-12-01', '2026-12-31')).toEqual(['2026-12-25']);
    expect(occurrencesBetween('2027-01-01', null, '2026-12-01', '2026-12-31')).toEqual([]);
  });

  it('finds month-end dates in a later month', () => {
    expect(occurrencesBetween('2026-01-31', monthly, '2026-04-01', '2026-06-30')).toEqual(['2026-04-30', '2026-05-31', '2026-06-30']);
  });

  it('caps the number of dates', () => {
    expect(occurrencesBetween('2026-01-01', { frequency: 'daily', interval: 1 }, '2026-01-01', '2026-12-31', 10)).toHaveLength(10);
  });
});
