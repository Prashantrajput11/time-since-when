import { addDays, type RecurrenceRule } from '@/domain/calculations';
import type { Activity, Category, DayEvent } from '@/domain/models';
import type { ActivityWithLogs } from '@/services/database';
import { accents, palette } from '@/theme/tokens';

import {
  buildWidgetSnapshot,
  countdownDates,
  WIDGET_MAX_DATES,
  WIDGET_SNAPSHOT_VERSION,
  type WidgetSnapshotInput,
} from '../widget-snapshot';

const TODAY = '2026-12-11';
const STAMP = new Date(2026, 10, 20, 12).toISOString();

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

const travel: Category = {
  id: 'travel',
  name: 'Travel',
  icon: 'flight',
  colour: 'sky',
  isCustom: false,
  sortOrder: 0,
  createdAt: STAMP,
  updatedAt: STAMP,
};

const build = (input: Partial<WidgetSnapshotInput>) =>
  buildWidgetSnapshot({
    events: [],
    activities: [],
    categories: [travel],
    accent: 'terracotta',
    today: TODAY,
    link: (path) => `daystracker://${path.slice(1)}`,
    ...input,
  });

const rule = (frequency: RecurrenceRule['frequency'], interval = 1, endDate: string | null = null): RecurrenceRule => ({
  frequency,
  interval,
  endDate,
});

describe('countdownDates', () => {
  it('lists a one-off date until it passes, then keeps it as the last', () => {
    expect(countdownDates('2026-12-25', null, TODAY)).toEqual({ dates: ['2026-12-25'], last: null, more: false });
    expect(countdownDates(TODAY, null, TODAY)).toEqual({ dates: [TODAY], last: null, more: false });
    expect(countdownDates('2026-12-01', null, TODAY)).toEqual({ dates: [], last: '2026-12-01', more: false });
  });

  it('lists five years of a yearly date, 29 February falling on the 28th', () => {
    expect(countdownDates('2020-02-29', rule('yearly'), TODAY)).toEqual({
      dates: ['2027-02-28', '2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28'],
      last: '2026-02-28',
      more: true,
    });
  });

  it('caps a daily series and says it goes on', () => {
    const { dates, last, more } = countdownDates('2026-01-01', rule('daily'), TODAY);
    expect(dates).toHaveLength(WIDGET_MAX_DATES);
    expect(dates[0]).toBe(TODAY);
    expect(dates.at(-1)).toBe(addDays(TODAY, WIDGET_MAX_DATES - 1));
    expect(last).toBe('2026-12-10');
    expect(more).toBe(true);
  });

  it('stops at the end date', () => {
    expect(countdownDates('2026-12-01', rule('weekly', 1, '2026-12-31'), TODAY)).toEqual({
      dates: ['2026-12-15', '2026-12-22', '2026-12-29'],
      last: '2026-12-08',
      more: false,
    });
    expect(countdownDates('2026-01-15', rule('monthly', 1, '2026-11-30'), TODAY)).toEqual({
      dates: [],
      last: '2026-11-15',
      more: false,
    });
  });

  it('lists the next date of a rare series even past the five years', () => {
    expect(countdownDates('2020-01-01', rule('yearly', 20), TODAY)).toEqual({
      dates: ['2040-01-01'],
      last: '2020-01-01',
      more: true,
    });
  });
});

describe('buildWidgetSnapshot', () => {
  it('describes each kind with its key, link and dates', () => {
    const snapshot = build({
      events: [
        event({ id: 'goa', title: 'Goa trip', eventDate: '2026-12-25', categoryId: 'travel', isFavourite: true }),
        event({ id: 'mum', title: 'Mum', eventDate: '1960-03-04', recurrence: rule('yearly') }),
        event({ id: 'us', title: 'Together', type: 'since', eventDate: '2020-02-14' }),
      ],
      activities: [
        activity({ id: 'hair', title: 'Haircut', targetInterval: { frequency: 'weekly', interval: 4 } }, '2026-11-17'),
        activity({ id: 'dentist', title: 'Dentist' }, null),
      ],
    });

    expect(snapshot.items).toEqual([
      expect.objectContaining({
        key: 'event:goa',
        kind: 'countdown',
        title: 'Goa trip',
        category: 'Travel',
        favourite: true,
        link: 'daystracker://event/goa',
        dates: ['2026-12-25'],
        last: null,
        more: false,
        repeat: null,
      }),
      expect.objectContaining({ key: 'event:mum', kind: 'countdown', repeat: 'every year', last: '2026-03-04', more: true }),
      expect.objectContaining({ key: 'event:us', kind: 'since', start: '2020-02-14', link: 'daystracker://event/us' }),
      expect.objectContaining({
        key: 'activity:hair',
        kind: 'activity',
        lastDone: '2026-11-17',
        due: '2026-12-15',
        link: 'daystracker://activity/hair',
      }),
      expect.objectContaining({ key: 'activity:dentist', kind: 'activity', lastDone: null, due: null, category: null }),
    ]);
  });

  it('uses the item’s colour, else its category’s, else its kind’s', () => {
    const snapshot = build({
      events: [
        event({ id: 'own', colour: 'rose', categoryId: 'travel' }),
        event({ id: 'cat', categoryId: 'travel' }),
        event({ id: 'kind', type: 'since', eventDate: '2020-01-01' }),
      ],
    });
    const colours = snapshot.items.map((item) => item.colours);
    expect(colours[0]).toEqual({
      light: { tint: palette.light.rose.tint, ink: palette.light.rose.ink },
      dark: { tint: palette.dark.rose.tint, ink: palette.dark.rose.ink },
    });
    expect(colours[1].light.ink).toBe(palette.light.sky.ink);
    expect(colours[2].dark.tint).toBe(palette.dark.lavender.tint);
  });

  it('carries the accent, a link for adding a day, the version and the date', () => {
    const snapshot = build({ accent: 'sage' });
    expect(snapshot.version).toBe(WIDGET_SNAPSHOT_VERSION);
    expect(snapshot.createdOn).toBe(TODAY);
    expect(snapshot.newLink).toBe('daystracker://event/new');
    expect(snapshot.accent).toEqual({
      light: { strong: accents.light.sage.strong, tint: accents.light.sage.tint, onStrong: accents.light.sage.onStrong },
      dark: { strong: accents.dark.sage.strong, tint: accents.dark.sage.tint, onStrong: accents.dark.sage.onStrong },
    });
    expect(snapshot.items).toEqual([]);
  });

  it('tells the widget studio about Pro, with a link to it', () => {
    expect(build({}).pro).toBe(false);
    const snapshot = build({ pro: true });
    expect(snapshot.pro).toBe(true);
    expect(snapshot.proLink).toBe('daystracker://pro');
  });

  it('says when each countdown was added, and passes on stored cover photos only', () => {
    const stored = 'file:///data/user/0/app/files/covers/abc.jpg';
    const snapshot = build({
      events: [
        event({ id: 'goa', coverImageUri: stored }),
        event({ id: 'gallery', coverImageUri: 'content://media/external/images/1' }),
        event({ id: 'us', type: 'since', eventDate: '2020-02-14', coverImageUri: stored }),
      ],
    });
    expect(snapshot.items[0]).toEqual(expect.objectContaining({ from: '2026-11-20', photo: stored }));
    expect(snapshot.items[1]).toEqual(expect.objectContaining({ photo: null }));
    expect(snapshot.items[2]).toEqual(expect.objectContaining({ kind: 'since', photo: stored }));
  });

  it('lists each activity’s logs from the last week, once a day', () => {
    const snapshot = build({
      activities: [activity({ id: 'gym', title: 'Gym' }, '2026-12-10')],
      recentLogs: [
        { activityId: 'gym', occurrenceDate: '2026-12-10' },
        { activityId: 'gym', occurrenceDate: '2026-12-05' },
        { activityId: 'gym', occurrenceDate: '2026-12-10' },
        { activityId: 'gym', occurrenceDate: '2026-12-04' },
        { activityId: 'other', occurrenceDate: '2026-12-09' },
      ],
    });
    expect(snapshot.items[0]).toEqual(expect.objectContaining({ key: 'activity:gym', recent: ['2026-12-05', '2026-12-10'] }));
  });

  it('is plain JSON, as the widget reads it', () => {
    const snapshot = build({ events: [event({ id: 'a', recurrence: rule('monthly', 6, '2030-01-01') })] });
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });
});
