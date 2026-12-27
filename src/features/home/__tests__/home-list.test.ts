import type { Activity, DayEvent } from '@/domain/models';
import type { ActivityWithLogs } from '@/services/database';

import { buildHomeList, homeSections } from '../home-list';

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

function activity(overrides: Partial<Activity>, last: string | null, count = last ? 1 : 0): ActivityWithLogs {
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
    logs: { count, first: last, last },
  };
}

const titles = (list: ReturnType<typeof buildHomeList>) => list.items.map((item) => item.title);

describe('buildHomeList', () => {
  const events = [
    event({ title: 'Done', eventDate: '2026-12-01' }),
    event({ title: 'Far', eventDate: '2027-03-01' }),
    event({ title: 'Soon', eventDate: '2026-12-20' }),
    event({ title: 'Together', type: 'since', eventDate: '2020-02-14' }),
    event({ title: 'New job', type: 'since', eventDate: '2026-09-01', isFavourite: true }),
    event({ title: 'Now', eventDate: TODAY }),
  ];

  it('features the soonest countdown and orders the rest, favourites first', () => {
    const list = buildHomeList(events, [], { filter: 'all' }, TODAY);
    expect(list.featured?.event.title).toBe('Now');
    expect(titles(list)).toEqual(['New job', 'Soon', 'Far', 'Together', 'Done']);
    // The finished countdown counts only in the total.
    expect(list.stats).toEqual({ total: 6, upcoming: 3, since: 2, activities: 0 });
    expect(list.isEmpty).toBe(false);
  });

  it('filters by tab', () => {
    expect(titles(buildHomeList(events, [], { filter: 'upcoming' }, TODAY))).toEqual(['Soon', 'Far']);
    const since = buildHomeList(events, [], { filter: 'since' }, TODAY);
    expect(since.featured).toBeNull();
    expect(titles(since)).toEqual(['New job', 'Together']);
  });

  it('knows when there is nothing at all', () => {
    expect(buildHomeList([], [], { filter: 'since' }, TODAY)).toMatchObject({ isEmpty: true, featured: null, items: [] });
  });

  describe('with activities', () => {
    const activities = [
      activity({ title: 'Never' }, null),
      activity({ title: 'Plants' }, '2026-12-08'),
      activity({ title: 'Car service' }, '2026-01-10'),
      activity({ title: 'Haircut', targetInterval: { frequency: 'weekly', interval: 4 } }, '2026-11-01'),
      activity({ title: 'Gym', targetInterval: { frequency: 'daily', interval: 2 } }, '2026-12-10'),
    ];

    it('puts the most pressing first: overdue, then due soonest, then longest since, then never done', () => {
      expect(titles(buildHomeList([], activities, { filter: 'activities' }, TODAY))).toEqual(['Haircut', 'Gym', 'Car service', 'Plants', 'Never']);
    });

    it('places activities after countdowns and before since days under All', () => {
      const list = buildHomeList(events, activities.slice(1, 2), { filter: 'all' }, TODAY);
      expect(titles(list)).toEqual(['New job', 'Soon', 'Far', 'Plants', 'Together', 'Done']);
      expect(list.stats.activities).toBe(1);
    });

    it('has no featured card on the Activities tab', () => {
      const list = buildHomeList(events, activities, { filter: 'activities' }, TODAY);
      expect(list.featured).toBeNull();
      expect(list.items.every((item) => item.kind === 'activity')).toBe(true);
    });

    it('is not empty with only activities', () => {
      expect(buildHomeList([], activities, { filter: 'upcoming' }, TODAY)).toMatchObject({ isEmpty: false, items: [] });
    });

    it('puts favourite activities first', () => {
      const list = buildHomeList([], [...activities, activity({ title: 'Call Mum', isFavourite: true }, '2026-12-11')], { filter: 'activities' }, TODAY);
      expect(titles(list)[0]).toBe('Call Mum');
    });
  });

  describe('sorting and filters', () => {
    const items = [
      event({ title: 'banana', eventDate: '2027-01-10', categoryId: 'travel', createdAt: '2026-12-01T10:00:00.000Z' }),
      event({ title: 'Apple', eventDate: '2027-02-10', categoryId: 'work', createdAt: '2026-12-05T10:00:00.000Z' }),
      event({ title: 'Cherry', eventDate: '2026-12-20', categoryId: 'travel', createdAt: '2026-12-03T10:00:00.000Z' }),
      event({ title: 'Date', type: 'since', eventDate: '2020-01-01', categoryId: 'work', isFavourite: true, createdAt: '2026-11-01T10:00:00.000Z' }),
    ];

    it('sorts by name, ignoring case, with favourites still first and the soonest still featured', () => {
      const list = buildHomeList(items, [], { filter: 'all', sort: 'name' }, TODAY);
      expect(list.featured?.event.title).toBe('Cherry');
      expect(titles(list)).toEqual(['Date', 'Apple', 'banana']);
    });

    it('sorts by most recently added', () => {
      expect(titles(buildHomeList(items, [], { filter: 'all', sort: 'recent' }, TODAY))).toEqual(['Date', 'Apple', 'banana']);
      const list = buildHomeList(items, [activity({ title: 'Gym', createdAt: '2026-12-10T10:00:00.000Z' }, null)], { filter: 'all', sort: 'recent' }, TODAY);
      expect(titles(list)).toEqual(['Date', 'Gym', 'Apple', 'banana']);
    });

    it('filters by category, featuring only what passes', () => {
      const list = buildHomeList(items, [], { filter: 'all', categoryId: 'work' }, TODAY);
      expect(list.featured?.event.title).toBe('Apple');
      expect(titles(list)).toEqual(['Date']);
      expect(list.stats).toEqual({ total: 4, upcoming: 3, since: 1, activities: 0 });
    });

    it('shows only favourites', () => {
      const list = buildHomeList(items, [], { filter: 'all', favouritesOnly: true }, TODAY);
      expect(list.featured).toBeNull();
      expect(titles(list)).toEqual(['Date']);
    });
  });
});

describe('homeSections', () => {
  const events = [
    event({ title: 'Done', eventDate: '2026-12-01' }),
    event({ title: 'Soon', eventDate: '2026-12-20' }),
    event({ title: 'Far', eventDate: '2027-03-01' }),
    event({ title: 'Together', type: 'since', eventDate: '2020-02-14' }),
    event({ title: 'New job', type: 'since', eventDate: '2026-09-01', isFavourite: true }),
  ];
  const activities = [activity({ title: 'Haircut' }, '2026-11-20')];
  const grouped = (sort: 'smart' | 'name' | 'recent', filter: 'all' | 'upcoming' = 'all') => {
    const list = buildHomeList(events, activities, { filter, sort }, TODAY);
    return homeSections(list.items, sort).map((section) => [section.title, section.items.map((item) => item.title)]);
  };

  it('groups the smart order, keeping the order inside each group, favourites first', () => {
    // 'Soon' is Next up, above the list.
    expect(grouped('smart')).toEqual([
      ['Coming up', ['Far']],
      ['Activities', ['Haircut']],
      ['Counting since', ['New job', 'Together']],
      ['Done', ['Done']],
    ]);
  });

  it('leaves out the title when there is only one group', () => {
    expect(grouped('smart', 'upcoming')).toEqual([[null, ['Far']]]);
  });

  it('keeps A to Z and Newest as one list', () => {
    expect(grouped('name')).toEqual([[null, ['New job', 'Done', 'Far', 'Haircut', 'Together']]]);
  });

  it('has no groups for an empty list', () => {
    expect(homeSections([], 'smart')).toEqual([]);
  });
});
