import { activityStats, historyWithGaps, isValidTarget, statsFromSummary, summarizeLogs } from '../activity-stats';

const TODAY = '2026-12-11';

describe('activityStats', () => {
  it('is empty before the first log', () => {
    expect(activityStats([], TODAY, { frequency: 'monthly', interval: 6 })).toEqual({
      count: 0,
      lastDate: null,
      daysSince: null,
      averageIntervalDays: null,
      nextDue: null,
      dueInDays: null,
    });
  });

  it('works from unsorted logs', () => {
    expect(activityStats(['2026-06-01', '2026-12-01', '2026-09-01'], TODAY, { frequency: 'monthly', interval: 6 })).toEqual({
      count: 3,
      lastDate: '2026-12-01',
      daysSince: 10,
      averageIntervalDays: 91.5,
      nextDue: '2027-06-01',
      dueInDays: 172,
    });
  });

  it('has no average with one log, and no due date without a target', () => {
    const stats = activityStats(['2026-12-01'], TODAY);
    expect(stats.averageIntervalDays).toBeNull();
    expect(stats.nextDue).toBeNull();
    expect(stats.dueInDays).toBeNull();
  });

  it('counts several logs on one day', () => {
    const stats = activityStats(['2026-12-01', '2026-12-01'], TODAY);
    expect(stats.count).toBe(2);
    expect(stats.averageIntervalDays).toBe(0);
  });

  it('reports overdue activities with a negative due count', () => {
    expect(activityStats(['2026-01-01'], TODAY, { frequency: 'monthly', interval: 1 }).dueInDays).toBe(-313);
  });

  it('rounds the average to one decimal', () => {
    expect(activityStats(['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05'], TODAY).averageIntervalDays).toBe(1.3);
  });
});

describe('historyWithGaps', () => {
  it('lists newest first with the gap to the previous log', () => {
    const items = [
      { id: 'c', occurrenceDate: '2026-11-20', createdAt: '2026-11-20T09:00:00.000Z' },
      { id: 'a', occurrenceDate: '2026-12-01', createdAt: '2026-12-01T10:00:00.000Z' },
      { id: 'b', occurrenceDate: '2026-12-01', createdAt: '2026-12-01T18:00:00.000Z' },
    ];
    expect(historyWithGaps(items).map((e) => [e.item.id, e.daysSincePrevious])).toEqual([
      ['b', 0],
      ['a', 11],
      ['c', null],
    ]);
  });
});

describe('summarizeLogs and statsFromSummary', () => {
  it('give the same stats as the full list', () => {
    const dates = ['2026-06-01', '2026-12-01', '2026-09-01'];
    const target = { frequency: 'monthly', interval: 6 } as const;
    expect(statsFromSummary(summarizeLogs(dates), TODAY, target)).toEqual(activityStats(dates, TODAY, target));
    expect(summarizeLogs(dates)).toEqual({ count: 3, first: '2026-06-01', last: '2026-12-01' });
  });

  it('handle no logs', () => {
    expect(summarizeLogs([])).toEqual({ count: 0, first: null, last: null });
    expect(statsFromSummary({ count: 0, first: null, last: null }, TODAY).daysSince).toBeNull();
  });

  it('keep month ends: due a month after 31 January is 28 February', () => {
    expect(statsFromSummary({ count: 1, first: '2027-01-31', last: '2027-01-31' }, '2027-02-01', { frequency: 'monthly', interval: 1 }).nextDue).toBe(
      '2027-02-28',
    );
  });
});

describe('isValidTarget', () => {
  it('accepts whole intervals from 1 to 999 and known frequencies', () => {
    expect(isValidTarget({ frequency: 'weekly', interval: 2 })).toBe(true);
    expect(isValidTarget({ frequency: 'weekly', interval: 0 })).toBe(false);
    expect(isValidTarget({ frequency: 'weekly', interval: 1.5 })).toBe(false);
    expect(isValidTarget({ frequency: 'hourly' as 'daily', interval: 1 })).toBe(false);
  });
});
