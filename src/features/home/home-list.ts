import type { CivilDate } from '@/domain/calculations';
import type { DayEvent } from '@/domain/models';
import { activityRank, describeActivity, type ActivityView } from '@/features/activities/activity-view';
import type { ItemKind } from '@/features/common/look';
import { describeEvent, type EventView } from '@/features/events/event-view';
import type { ActivityWithLogs, HomeSort } from '@/services/database';

export type HomeFilter = 'all' | 'upcoming' | 'since' | 'activities';

export interface HomeStats {
  upcoming: number;
  since: number;
  activities: number;
}

interface ItemBase {
  key: string;
  id: string;
  title: string;
  /** Countdown, since or activity. */
  itemKind: ItemKind;
  categoryId: string | null;
  isFavourite: boolean;
  createdAt: string;
}

/** One countdown, since day or activity, as Home, search and the archive list it. */
export type HomeItem = (ItemBase & { kind: 'event'; view: EventView }) | (ItemBase & { kind: 'activity'; view: ActivityView });

export function eventItem(view: EventView): HomeItem {
  const { event } = view;
  return {
    kind: 'event',
    key: `event:${event.id}`,
    id: event.id,
    title: event.title,
    itemKind: event.type,
    categoryId: event.categoryId,
    isFavourite: event.isFavourite,
    createdAt: event.createdAt,
    view,
  };
}

export function activityItem(view: ActivityView): HomeItem {
  const { activity } = view;
  return {
    kind: 'activity',
    key: `activity:${activity.id}`,
    id: activity.id,
    title: activity.title,
    itemKind: 'activity',
    categoryId: activity.categoryId,
    isFavourite: activity.isFavourite,
    createdAt: activity.createdAt,
    view,
  };
}

/** Every event and activity as items, in no particular order. */
export function toItems(events: readonly DayEvent[], activities: readonly ActivityWithLogs[], today: CivilDate): HomeItem[] {
  return [
    ...events.map((event) => eventItem(describeEvent(event, today))),
    ...activities.map(({ activity, logs }) => activityItem(describeActivity(activity, logs, today))),
  ];
}

/**
 * Today first, then countdowns by how soon they come, then activities (most
 * pressing first), then "since" days with the most recent first, then finished
 * countdowns, most recent first.
 */
function rank(item: HomeItem): [number, number, number] {
  if (item.kind === 'activity') return [2, ...activityRank(item.view)];
  const { state } = item.view;
  switch (state.kind) {
    case 'today':
      return [0, 0, 0];
    case 'upcoming':
      return [1, 0, state.daysLeft];
    case 'notYet':
      return [1, 0, state.daysUntil];
    case 'elapsed':
      return [3, 0, state.days];
    case 'done':
      return [4, 0, state.daysAgo];
  }
}

const byTitle = (a: HomeItem, b: HomeItem) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });

/** The default ("smart") order. */
export function compareItems(a: HomeItem, b: HomeItem): number {
  const [ra, rb] = [rank(a), rank(b)];
  return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2] || byTitle(a, b);
}

const COMPARE: Record<HomeSort, (a: HomeItem, b: HomeItem) => number> = {
  smart: compareItems,
  name: (a, b) => byTitle(a, b) || compareItems(a, b),
  recent: (a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0) || compareItems(a, b),
};

export interface HomeOptions {
  filter: HomeFilter;
  sort?: HomeSort;
  /** Only items in this category. */
  categoryId?: string | null;
  favouritesOnly?: boolean;
}

export interface HomeList {
  /** Totals of everything stored, whatever the filters. */
  stats: HomeStats;
  /** The soonest upcoming countdown that passes the filters, shown large; only on All and Upcoming. */
  featured: EventView | null;
  /** Everything else that passes the filters, favourites first. */
  items: HomeItem[];
  /** True when there is nothing at all, on any tab. */
  isEmpty: boolean;
}

function inTab(item: HomeItem, filter: HomeFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'upcoming':
      return item.kind === 'event' && item.view.isUpcoming;
    case 'since':
      return item.itemKind === 'since';
    case 'activities':
      return item.kind === 'activity';
  }
}

export function buildHomeList(
  events: readonly DayEvent[],
  activities: readonly ActivityWithLogs[],
  { filter, sort = 'smart', categoryId = null, favouritesOnly = false }: HomeOptions,
  today: CivilDate,
): HomeList {
  const all = toItems(events, activities, today);
  const stats: HomeStats = {
    upcoming: all.filter((item) => item.kind === 'event' && item.view.isUpcoming).length,
    since: all.filter((item) => item.itemKind === 'since').length,
    activities: activities.length,
  };
  const shown = all.filter(
    (item) => inTab(item, filter) && (categoryId === null || item.categoryId === categoryId) && (!favouritesOnly || item.isFavourite),
  );

  // "Next up" is always the soonest, whatever order the list below it is in.
  const featuredItem =
    filter === 'all' || filter === 'upcoming'
      ? [...shown].sort(compareItems).find((item) => item.kind === 'event' && item.view.isUpcoming)
      : undefined;
  const compare = COMPARE[sort];
  const items = shown
    .filter((item) => item !== featuredItem)
    .sort((a, b) => Number(b.isFavourite) - Number(a.isFavourite) || compare(a, b));
  return {
    stats,
    featured: featuredItem?.kind === 'event' ? featuredItem.view : null,
    items,
    isEmpty: all.length === 0,
  };
}
