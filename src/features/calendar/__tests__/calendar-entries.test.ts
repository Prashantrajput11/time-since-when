import type { Activity, ActivityOccurrence, DayEvent } from '@/domain/models';
import type { ActivityWithLogs } from '@/services/database';

import { formatMilestone } from '@/lib/format-date';

import { calendarEntries, countMarkers, markersOf } from '../calendar-entries';

const TODAY = '2026-12-11';
const STAMP = '2026-11-20T12:00:00.000Z';

function event(overrides: Partial<DayEvent>): DayEvent {
  return {
    id: overrides.title ?? 'id',
    title: 'Event',
    type: 'countdown',
    categoryId: null,
    eventDate: '2026-12-25',
    icon: null,
    colour: null,
    coverImageUri: null,
    recurrence: null,
    reminders: null,
    isFavourite: false,
    isArchived: false,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function activity(overrides: Partial<Activity>, last: string | null): ActivityWithLogs {
  return {
    activity: {
      id: overrides.title ?? 'id',
      title: 'Activity',
      categoryId: null,
      icon: null,
      colour: null,
      targetInterval: null,
      reminders: null,
      isFavourite: false,
      isArchived: false,
      createdAt: STAMP,
      updatedAt: STAMP,
      ...overrides,
    },
    logs: { count: last ? 1 : 0, first: last, last },
  };
}

let logId = 0;
function log(activityId: string, occurrenceDate: string, note: string | null = null): ActivityOccurrence {
  logId += 1;
  return { id: `log-${logId}`, activityId, occurrenceDate, note, createdAt: STAMP, updatedAt: STAMP };
}

const details = (map: Map<string, { title: string; detail: string }[]>, date: string) =>
  (map.get(date) ?? []).map((entry) => `${entry.title}: ${entry.detail}`);

describe('formatMilestone', () => {
  it('names only the parts that are not zero', () => {
    expect(formatMilestone({ years: 1, months: 0, days: 0 })).toBe('1 year');
    expect(formatMilestone({ years: 2, months: 6, days: 0 })).toBe('2 years, 6 months');
    expect(formatMilestone({ years: 0, months: 0, days: 0 })).toBe('0 days');
  });
});

describe('calendarEntries', () => {
  it('marks every repeat of a countdown in range, relative to today', () => {
    const map = calendarEntries(
      [
        event({ title: 'Goa', eventDate: '2026-12-25' }),
        event({ title: 'Rent', eventDate: '2026-11-27', recurrence: { frequency: 'weekly', interval: 2, endDate: null } }),
        event({ title: 'Gone', eventDate: '2026-12-01' }),
      ],
      [],
      [],
      '2026-12-01',
      '2026-12-31',
      TODAY,
    );
    expect(details(map, '2026-12-25')).toEqual(['Goa: In 14 days', 'Rent: In 14 days']);
    expect(details(map, '2026-12-01')).toEqual(['Gone: 10 days ago']);
    expect([...map.keys()].filter((date) => map.get(date)?.some((e) => e.title === 'Rent')).sort()).toEqual([
      '2026-12-11',
      '2026-12-25',
    ]);
  });

  it('marks a since day’s first day, anniversaries and every hundredth day, merged per day', () => {
    // 2020-02-14 + 2,500 days = 2026-12-19; the anniversaries fall on 14 Feb.
    const since = event({ title: 'Together', type: 'since', eventDate: '2020-02-14' });
    const december = calendarEntries([since], [], [], '2026-12-01', '2026-12-31', TODAY);
    expect(details(december, '2026-12-19')).toEqual(['Together: 2,500 days']);
    expect(december.size).toBe(1);

    const february = calendarEntries([since], [], [], '2021-02-01', '2021-02-28', TODAY);
    expect(details(february, '2021-02-14')).toEqual(['Together: 1 year']);

    const first = calendarEntries([since], [], [], '2020-02-01', '2020-05-31', TODAY);
    expect(details(first, '2020-02-14')).toEqual(['Together: Day one']);
    expect(details(first, '2020-05-24')).toEqual(['Together: 100 days']);

    // 2026-03-03 + 100 days = 2026-06-11, also its 3-month mark.
    const monthly = event({
      title: 'Quit',
      type: 'since',
      eventDate: '2026-03-03',
      recurrence: { frequency: 'monthly', interval: 1, endDate: null },
    });
    const june = calendarEntries([monthly], [], [], '2026-06-01', '2026-06-30', TODAY);
    expect(details(june, '2026-06-03')).toEqual(['Quit: 3 months']);
    expect(details(june, '2026-06-11')).toEqual(['Quit: 100 days']);
  });

  it('merges an item’s milestones that fall on the same day', () => {
    // 2018-03-01 + 3,000 days = 2026-05-18.
    const move = event({ title: 'Move', type: 'since', eventDate: '2018-03-01' });
    expect(details(calendarEntries([move], [], [], '2026-05-01', '2026-05-31', TODAY), '2026-05-18')).toEqual(['Move: 3,000 days']);

    // Repeating daily, every day is a milestone, so the 100th day (11 Apr) carries both labels.
    const streak = event({
      title: 'Streak',
      type: 'since',
      eventDate: '2026-01-01',
      recurrence: { frequency: 'daily', interval: 1, endDate: null },
    });
    const april = calendarEntries([streak], [], [], '2026-04-11', '2026-04-11', TODAY);
    expect(details(april, '2026-04-11')).toEqual(['Streak: 3 months, 10 days · 100 days']);
  });

  it('groups logs per activity and day, and marks when activities next come due', () => {
    const activities = [
      activity({ title: 'Haircut', targetInterval: { frequency: 'monthly', interval: 1 } }, '2026-11-20'),
      activity({ title: 'Gym', targetInterval: { frequency: 'daily', interval: 2 } }, '2026-12-08'),
      activity({ title: 'Plants' }, '2026-12-09'),
    ];
    const logs = [
      log('Gym', '2026-12-08'),
      log('Gym', '2026-12-08'),
      log('Plants', '2026-12-09', 'Repotted the fern'),
      log('Haircut', '2026-11-20'),
      log('Archived', '2026-12-09'),
    ];
    const map = calendarEntries([], activities, logs, '2026-12-01', '2026-12-31', TODAY);
    expect(details(map, '2026-12-08')).toEqual(['Gym: Logged twice']);
    expect(details(map, '2026-12-09')).toEqual(['Plants: Logged · Repotted the fern']);
    expect(details(map, '2026-12-10')).toEqual(['Gym: Was due yesterday']);
    expect(details(map, '2026-12-20')).toEqual(['Haircut: Due in 9 days']);
    expect(map.has('2026-11-20')).toBe(false);
  });

  it('lists a day’s markers in a fixed order and counts them for the legend', () => {
    const map = calendarEntries(
      [event({ title: 'Goa', eventDate: '2026-12-09' })],
      [activity({ title: 'Plants' }, '2026-12-09')],
      [log('Plants', '2026-12-09'), log('Plants', '2026-12-10')],
      '2026-12-01',
      '2026-12-31',
      TODAY,
    );
    expect(markersOf(map.get('2026-12-09'))).toEqual(['countdown', 'logged']);
    expect(markersOf(map.get('2026-12-02'))).toEqual([]);
    expect(countMarkers(map)).toEqual({ countdown: 1, milestone: 0, logged: 2, due: 0 });
  });
});
