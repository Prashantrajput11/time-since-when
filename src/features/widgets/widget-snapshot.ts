import {
  addDays,
  compareDates,
  nextOccurrence,
  occurrencesBetween,
  previousOccurrence,
  statsFromSummary,
  today as dateOn,
  type CivilDate,
  type RecurrenceRule,
} from '@/domain/calculations';
import type { AccentKey, ActivityOccurrence, Category, DayEvent } from '@/domain/models';
import { resolveLook, type ItemKind } from '@/features/common/look';
import { isStoredCover } from '@/features/events/cover-paths';
import { describeRule } from '@/features/events/event-view';
import type { ActivityWithLogs } from '@/services/database';
import { accents, palette } from '@/theme/tokens';

/*
 * What the home-screen widgets get from the app (docs/DECISIONS.md, Phase 5).
 *
 * The widgets work out day counts themselves (modules/days-widgets, WidgetModel.kt),
 * so this lists dates, not counts, and stays right for days or years without the app.
 * Change the format here and in WidgetStore.kt together, and bump the version.
 */

export const WIDGET_SNAPSHOT_VERSION = 2;

/** How many days of logs an activity lists, for the Streak design's week of squares. */
export const WIDGET_RECENT_DAYS = 7;

/** How far ahead a repeating countdown's dates are listed. */
export const WIDGET_HORIZON_DAYS = 5 * 365;

/** At most this many dates per countdown: about two months of a daily one. */
export const WIDGET_MAX_DATES = 64;

interface Shades<T> {
  light: T;
  dark: T;
}

export interface WidgetColours {
  tint: string;
  ink: string;
}

export interface WidgetAccent {
  strong: string;
  tint: string;
  onStrong: string;
}

interface WidgetItemBase {
  /** 'event:<id>' or 'activity:<id>', as Home keys items; widgets remember picks by it. */
  key: string;
  kind: ItemKind;
  title: string;
  category: string | null;
  favourite: boolean;
  /** Opens the item in the app. */
  link: string;
  colours: Shades<WidgetColours>;
}

export interface WidgetCountdown extends WidgetItemBase {
  kind: 'countdown';
  /** The day it was added, where the wait began: the designs' progress bars fill from it. */
  from: CivilDate | null;
  /** Its cover photo, a file in the app's storage, for the photo designs. */
  photo: string | null;
  /** The next dates from today, ascending. */
  dates: CivilDate[];
  /** The last date before today, for "Done, N days ago". */
  last: CivilDate | null;
  /** The series goes on after the last of `dates`. */
  more: boolean;
  /** 'every year', added to the date line. */
  repeat: string | null;
}

export interface WidgetSince extends WidgetItemBase {
  kind: 'since';
  start: CivilDate;
  photo: string | null;
}

export interface WidgetActivity extends WidgetItemBase {
  kind: 'activity';
  lastDone: CivilDate | null;
  /** When the target says it's next due. */
  due: CivilDate | null;
  /** The days it was logged in the last week, ascending, once each. */
  recent: CivilDate[];
}

export type WidgetItem = WidgetCountdown | WidgetSince | WidgetActivity;

export interface WidgetSnapshot {
  version: typeof WIDGET_SNAPSHOT_VERSION;
  /** The day it was made. */
  createdOn: CivilDate;
  accent: Shades<WidgetAccent>;
  /** Opens the app's "new countdown" screen, for an empty widget. */
  newLink: string;
  /** Days Tracker Pro is owned, so the Pro widget designs and fonts show. */
  pro: boolean;
  /** Opens the Pro screen, from the widget studio. */
  proLink: string;
  items: WidgetItem[];
}

export interface WidgetSnapshotInput {
  /** Not archived. */
  events: readonly DayEvent[];
  /** Not archived. */
  activities: readonly ActivityWithLogs[];
  categories: readonly Category[];
  accent: AccentKey;
  today: CivilDate;
  /** Turns an app path into a deep link, e.g. Linking.createURL. */
  link: (path: string) => string;
  pro?: boolean;
  /** Logs from the last [WIDGET_RECENT_DAYS] days. */
  recentLogs?: readonly Pick<ActivityOccurrence, 'activityId' | 'occurrenceDate'>[];
}

/** The local day a timestamp falls on; null if it isn't one. */
function dayOf(timestamp: string): CivilDate | null {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? null : dateOn(date);
}

/** A cover the widgets can open: one copied into the app's storage. */
const widgetPhoto = (uri: string | null) => (uri && uri.startsWith('file://') && isStoredCover(uri) ? uri : null);

/** A countdown's coming dates, and its last one for when they have all passed. */
export function countdownDates(
  start: CivilDate,
  rule: RecurrenceRule | null,
  today: CivilDate,
): Pick<WidgetCountdown, 'dates' | 'last' | 'more'> {
  const last = previousOccurrence(start, rule, addDays(today, -1));
  if (!rule) return { dates: compareDates(start, today) >= 0 ? [start] : [], last, more: false };

  let dates = occurrencesBetween(start, rule, today, addDays(today, WIDGET_HORIZON_DAYS), WIDGET_MAX_DATES);
  if (dates.length === 0) {
    // Nothing within the horizon (say, every ten years): list the next one anyway.
    const next = nextOccurrence(start, rule, today);
    dates = next ? [next] : [];
  }
  const end = dates.at(-1);
  const more = end !== undefined && nextOccurrence(start, rule, addDays(end, 1)) !== null;
  return { dates, last, more };
}

export function buildWidgetSnapshot({ events, activities, categories, accent, today, link, pro = false, recentLogs = [] }: WidgetSnapshotInput): WidgetSnapshot {
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const weekStart = addDays(today, -(WIDGET_RECENT_DAYS - 1));
  const recentByActivity = new Map<string, Set<CivilDate>>();
  for (const log of recentLogs) {
    if (compareDates(log.occurrenceDate, weekStart) < 0 || compareDates(log.occurrenceDate, today) > 0) continue;
    const days = recentByActivity.get(log.activityId) ?? new Set<CivilDate>();
    days.add(log.occurrenceDate);
    recentByActivity.set(log.activityId, days);
  }

  const base = (
    kind: ItemKind,
    path: string,
    key: string,
    item: { title: string; categoryId: string | null; isFavourite: boolean; icon: string | null; colour: DayEvent['colour'] },
  ) => {
    const category = item.categoryId ? categoryById.get(item.categoryId) : undefined;
    const { colour } = resolveLook(item, kind, category);
    return {
      key,
      title: item.title,
      category: category?.name ?? null,
      favourite: item.isFavourite,
      link: link(path),
      colours: {
        light: { tint: palette.light[colour].tint, ink: palette.light[colour].ink },
        dark: { tint: palette.dark[colour].tint, ink: palette.dark[colour].ink },
      },
    };
  };

  const eventItems = events.map((event): WidgetItem => {
    const common = base(event.type, `/event/${event.id}`, `event:${event.id}`, event);
    const photo = widgetPhoto(event.coverImageUri);
    if (event.type === 'since') return { ...common, kind: 'since', start: event.eventDate, photo };
    return {
      ...common,
      kind: 'countdown',
      from: dayOf(event.createdAt),
      photo,
      ...countdownDates(event.eventDate, event.recurrence, today),
      repeat: event.recurrence ? describeRule(event.recurrence).toLowerCase() : null,
    };
  });

  const activityItems = activities.map(({ activity, logs }): WidgetItem => {
    const stats = statsFromSummary(logs, today, activity.targetInterval);
    return {
      ...base('activity', `/activity/${activity.id}`, `activity:${activity.id}`, activity),
      kind: 'activity',
      lastDone: stats.lastDate,
      due: stats.nextDue,
      recent: [...(recentByActivity.get(activity.id) ?? [])].sort(compareDates),
    };
  });

  const shades = (key: AccentKey) => {
    const pick = ({ strong, tint, onStrong }: WidgetAccent) => ({ strong, tint, onStrong });
    return { light: pick(accents.light[key]), dark: pick(accents.dark[key]) };
  };

  return {
    version: WIDGET_SNAPSHOT_VERSION,
    createdOn: today,
    accent: shades(accent),
    newLink: link('/event/new'),
    pro,
    proLink: link('/pro'),
    items: [...eventItems, ...activityItems],
  };
}
