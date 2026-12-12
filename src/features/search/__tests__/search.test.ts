import type { Activity, Category, DayEvent } from '@/domain/models';
import { toItems } from '@/features/home/home-list';

import { normalise, search, type SearchInput } from '../search';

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

function activity(overrides: Partial<Activity>): { activity: Activity; logs: { count: number; first: null; last: null } } {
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
    logs: { count: 0, first: null, last: null },
  };
}

function category(id: string, name: string, sortOrder: number): Category {
  return { id, name, icon: 'star', colour: 'sky', isCustom: false, sortOrder, createdAt: STAMP, updatedAt: STAMP };
}

const categories = [category('travel', 'Travel', 0), category('health', 'Health', 1), category('trivia', 'Trivia night', 2)];
const items = toItems(
  [
    event({ title: 'Goa trip', eventDate: '2027-01-10', categoryId: 'travel' }),
    event({ title: 'Road trip to Agra', eventDate: '2026-12-20', categoryId: 'travel' }),
    event({ title: 'Tripura visit', eventDate: '2027-03-01' }),
    event({ title: 'Stopped smoking', type: 'since', eventDate: '2025-06-01', categoryId: 'health' }),
    event({ title: 'Strip club? No. Café opening', eventDate: '2027-02-01' }),
  ],
  [activity({ title: 'Dentist', categoryId: 'health' })],
  TODAY,
);

const find = (overrides: Partial<SearchInput>) => search({ items, categories, query: '', type: 'all', categoryId: null, ...overrides });
const titles = (overrides: Partial<SearchInput>) => find(overrides).items.map((item) => item.title);

describe('normalise', () => {
  it('drops case, accents and extra spaces', () => {
    expect(normalise('  Café   Crème ')).toBe('cafe creme');
  });
});

describe('search', () => {
  it('shows nothing without a query or a category', () => {
    expect(find({ query: '   ' })).toEqual({ categories: [], items: [] });
  });

  it('ranks title starts, then word starts, then anywhere in the title', () => {
    expect(titles({ query: 'trip' })).toEqual(['Tripura visit', 'Road trip to Agra', 'Goa trip', 'Strip club? No. Café opening']);
  });

  it('ignores case and accents', () => {
    expect(titles({ query: 'CAFE' })).toEqual(['Strip club? No. Café opening']);
  });

  it('finds items by their category name', () => {
    expect(titles({ query: 'health' })).toEqual(['Dentist', 'Stopped smoking']);
    expect(titles({ query: 'goa travel' })).toEqual(['Goa trip']);
  });

  it('suggests categories that hold something, matched by the start of a word', () => {
    const suggested = (query: string) => find({ query }).categories.map(({ category: c, count }) => [c.name, count]);
    expect(suggested('tr')).toEqual([['Travel', 2]]);
    expect(suggested('night')).toEqual([]);
    expect(suggested('ravel')).toEqual([]);
    expect(find({ query: 'tr', categoryId: 'travel' }).categories).toEqual([]);
  });

  it('narrows by type and category', () => {
    expect(titles({ query: 'd', type: 'activity' })).toEqual(['Dentist']);
    expect(titles({ query: 'trip', categoryId: 'travel' })).toEqual(['Road trip to Agra', 'Goa trip']);
  });

  it('lists a whole category when there is no query, soonest first', () => {
    expect(titles({ categoryId: 'travel' })).toEqual(['Road trip to Agra', 'Goa trip']);
    expect(titles({ categoryId: 'health', type: 'since' })).toEqual(['Stopped smoking']);
  });
});
