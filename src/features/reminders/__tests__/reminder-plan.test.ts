import type { ReminderSettings } from '@/domain/models';
import { formatFullDate, formatShortDate } from '@/lib/format-date';

import {
  describeOffsets,
  offsetLabel,
  planReminders,
  reminderBlocker,
  reminderDays,
  remindersFor,
  timeNow,
  type EventReminderSource,
  type ReminderSource,
} from '../reminder-plan';

const clock = { today: '2026-12-11', now: '10:30' };
const at = (offsetsDays: number[], time = '09:00'): ReminderSettings => ({ offsetsDays, time });

const countdown = (overrides: Partial<EventReminderSource> = {}): ReminderSource => ({
  kind: 'countdown',
  id: 'goa',
  title: 'Goa trip',
  eventDate: '2026-12-25',
  recurrence: null,
  reminders: at([0, 1, 7]),
  ...overrides,
});

const when = (source: ReminderSource, c = clock) => remindersFor(source, c).map((r) => `${r.date} ${r.time}`);

describe('remindersFor', () => {
  it('counts back from a countdown’s date at the chosen time', () => {
    expect(when(countdown())).toEqual(['2026-12-18 09:00', '2026-12-24 09:00', '2026-12-25 09:00']);
  });

  it('says what is coming, from the day it fires', () => {
    const [week, tomorrow, today] = remindersFor(countdown(), clock);
    expect(week).toMatchObject({ title: 'Goa trip in 7 days', body: formatShortDate('2026-12-25') });
    expect(tomorrow).toMatchObject({ title: 'Tomorrow: Goa trip' });
    expect(today).toMatchObject({ title: 'Today: Goa trip', body: 'The day is here.', target: { kind: 'event', id: 'goa' } });
  });

  it('skips reminders whose moment has passed, including earlier today', () => {
    const soon = countdown({ eventDate: '2026-12-12', reminders: at([0, 1, 7]) });
    expect(when(soon)).toEqual(['2026-12-12 09:00']);
    expect(when(soon, { today: '2026-12-11', now: '08:59' })).toEqual(['2026-12-11 09:00', '2026-12-12 09:00']);
    expect(when(soon, { today: '2026-12-11', now: '09:00' })).toEqual(['2026-12-12 09:00']);
    expect(when(countdown({ eventDate: '2026-12-01' }))).toEqual([]);
  });

  it('follows a repeating countdown, a few at a time', () => {
    const rent = countdown({
      title: 'Rent',
      eventDate: '2026-01-01',
      recurrence: { frequency: 'monthly', interval: 1, endDate: null },
      reminders: at([1]),
    });
    expect(when(rent)).toEqual([
      '2026-12-31 09:00',
      '2027-01-31 09:00',
      '2027-02-28 09:00',
      '2027-03-31 09:00',
      '2027-04-30 09:00',
      '2027-05-31 09:00',
    ]);
  });

  it('stops when a series ends', () => {
    const ending = countdown({ eventDate: '2026-11-01', recurrence: { frequency: 'weekly', interval: 1, endDate: '2026-12-20' }, reminders: at([0]) });
    expect(when(ending)).toEqual(['2026-12-13 09:00', '2026-12-20 09:00']);
  });

  it('reminds of a since day’s anniversaries, never its first day', () => {
    const together: ReminderSource = {
      kind: 'since',
      id: 'us',
      title: 'Together',
      eventDate: '2020-02-14',
      recurrence: { frequency: 'yearly', interval: 1, endDate: null },
      reminders: at([0, 3], '20:00'),
    };
    const reminders = remindersFor(together, clock);
    expect(reminders.slice(0, 2).map((r) => [r.date, r.title])).toEqual([
      ['2027-02-11', 'Together: 7 years in 3 days'],
      ['2027-02-14', 'Together: 7 years today'],
    ]);
    expect(reminders[0].body).toBe(`Since ${formatFullDate('2020-02-14')}`);

    const started = { ...together, eventDate: '2026-12-11', recurrence: { frequency: 'monthly', interval: 1, endDate: null } } as const;
    expect(when(started)[0]).toBe('2027-01-08 20:00');
  });

  it('reminds when an activity is next due, counting from its last log', () => {
    const haircut: ReminderSource = {
      kind: 'activity',
      id: 'hair',
      title: 'Haircut',
      targetInterval: { frequency: 'monthly', interval: 1 },
      lastDone: '2026-11-20',
      reminders: at([0, 3]),
    };
    const reminders = remindersFor(haircut, clock);
    expect(reminders.map((r) => [r.date, r.title])).toEqual([
      ['2026-12-17', 'Haircut is due in 3 days'],
      ['2026-12-20', 'Haircut is due today'],
    ]);
    expect(reminders[1].body).toBe(`Last done ${formatFullDate('2026-11-20')}, 30 days ago`);
    expect(reminders[1].target).toEqual({ kind: 'activity', id: 'hair' });

    expect(remindersFor({ ...haircut, lastDone: null }, clock)).toEqual([]);
    expect(remindersFor({ ...haircut, lastDone: '2026-10-01' }, clock)).toEqual([]);
  });

  it('gives nothing without settings, or when the item can’t have reminders', () => {
    expect(remindersFor(countdown({ reminders: null }), clock)).toEqual([]);
    expect(remindersFor(countdown({ reminders: at([]) }), clock)).toEqual([]);
    const since: ReminderSource = { kind: 'since', id: 's', title: 'Moved', eventDate: '2025-01-01', recurrence: null, reminders: at([0]) };
    expect(remindersFor(since, clock)).toEqual([]);
    expect(reminderBlocker(since)).toMatch(/Repeats/);
    expect(reminderBlocker({ kind: 'activity', id: 'a', title: 'Gym', targetInterval: null, lastDone: null, reminders: at([0]) })).toMatch(
      /target/,
    );
    expect(reminderBlocker(countdown())).toBeNull();
  });

  it('keeps identifiers stable, and changes them when the words or time change', () => {
    const first = remindersFor(countdown(), clock).map((r) => r.identifier);
    expect(remindersFor(countdown(), clock).map((r) => r.identifier)).toEqual(first);
    expect(new Set(first).size).toBe(first.length);
    expect(remindersFor(countdown({ title: 'Goa!' }), clock)[0].identifier).not.toBe(first[0]);
    expect(remindersFor(countdown({ reminders: at([0, 1, 7], '08:00') }), clock)[0].identifier).not.toBe(first[0]);
  });
});

describe('planReminders', () => {
  it('merges every item’s reminders, soonest first, up to 60', () => {
    const daily = (id: string): ReminderSource =>
      countdown({ id, title: id, eventDate: '2026-12-12', recurrence: { frequency: 'daily', interval: 1, endDate: null }, reminders: at([0]) });
    const plan = planReminders(
      Array.from({ length: 12 }, (_, i) => daily(`item-${String(i).padStart(2, '0')}`)),
      clock,
    );
    expect(plan).toHaveLength(60);
    expect(plan[0]).toMatchObject({ date: '2026-12-12', title: 'Today: item-00' });
    expect(plan.filter((r) => r.target.id === 'item-00')).toHaveLength(5);
  });
});

describe('reminderDays', () => {
  const days = (source: ReminderSource, offsets: number[], c = clock) =>
    reminderDays(source, offsets, '09:00', c).map((d) => `${d.offset} ${d.state} ${d.date ?? '-'}`);

  it('dates each choice, soonest first, and puts the passed ones last', () => {
    // Goa is on Dec 25, 14 days after Dec 11: 30 days before has gone.
    expect(days(countdown(), [0, 1, 30, 7])).toEqual([
      '7 coming 2026-12-18',
      '1 coming 2026-12-24',
      '0 coming 2026-12-25',
      '30 passed -',
    ]);
  });

  it('counts a choice made for today as passed once its time has gone', () => {
    const soon = countdown({ eventDate: '2026-12-12' });
    expect(days(soon, [1], { today: '2026-12-11', now: '08:59' })).toEqual(['1 coming 2026-12-11']);
    expect(days(soon, [1], { today: '2026-12-11', now: '09:00' })).toEqual(['1 passed -']);
  });

  it('gives a repeating item’s next date for every choice', () => {
    const yearly = countdown({ eventDate: '2020-12-15', recurrence: { frequency: 'yearly', interval: 1, endDate: null } });
    // This year's "1 week before" was Dec 8, so the next is a year on.
    expect(days(yearly, [0, 7])).toEqual(['0 coming 2026-12-15', '7 coming 2027-12-08']);
  });

  it('waits for an activity’s first log', () => {
    const gym: ReminderSource = {
      kind: 'activity',
      id: 'gym',
      title: 'Gym',
      targetInterval: { frequency: 'weekly', interval: 1 },
      lastDone: null,
      reminders: at([0]),
    };
    expect(days(gym, [0, 1])).toEqual(['1 waiting -', '0 waiting -']);
    expect(days({ ...gym, lastDone: '2026-12-10' }, [0, 1])).toEqual(['1 coming 2026-12-16', '0 coming 2026-12-17']);
  });

  it('ignores the item’s saved choices, and repeats', () => {
    expect(days(countdown({ reminders: null }), [1, 1])).toEqual(['1 coming 2026-12-24']);
  });
});

describe('labels', () => {
  it('names offsets and lists them', () => {
    expect([0, 1, 3, 7, 14, 30].map(offsetLabel)).toEqual([
      'On the day',
      '1 day before',
      '3 days before',
      '1 week before',
      '2 weeks before',
      '30 days before',
    ]);
    expect(describeOffsets([7, 0])).toBe('On the day and 1 week before');
    expect(describeOffsets([1, 0, 7])).toBe('On the day, 1 day before and 1 week before');
    expect(describeOffsets([3])).toBe('3 days before');
  });

  it('reads the clock as HH:mm', () => {
    expect(timeNow(new Date(2026, 11, 11, 7, 5))).toBe('07:05');
  });
});
