import { monthGrid, shiftMonth, weekday } from '../calendar';

describe('weekday', () => {
  it.each([
    ['1970-01-01', 4],
    ['2026-12-11', 5],
    ['2026-12-01', 2],
    ['2026-02-01', 0],
    ['1969-12-31', 3],
  ] as const)('%s is weekday %i', (date, expected) => {
    expect(weekday(date)).toBe(expected);
  });
});

describe('shiftMonth', () => {
  it('crosses year ends', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth({ year: 2026, month: 5 }, 0)).toEqual({ year: 2026, month: 5 });
  });
});

describe('monthGrid', () => {
  it('pads to whole weeks starting on Monday', () => {
    const weeks = monthGrid({ year: 2026, month: 12 }, 1);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  });

  it('starts on Sunday when asked', () => {
    const weeks = monthGrid({ year: 2026, month: 2 }, 0);
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe('2026-02-01');
    expect(weeks[3][6]).toBe('2026-02-28');
  });

  it('includes 29 February in leap years', () => {
    expect(monthGrid({ year: 2024, month: 2 }, 1).flat()).toContain('2024-02-29');
    expect(monthGrid({ year: 2026, month: 2 }, 1).flat().filter(Boolean)).toHaveLength(28);
  });
});
