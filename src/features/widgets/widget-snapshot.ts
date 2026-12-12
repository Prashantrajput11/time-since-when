import {
  addDays,
  compareDates,
  nextOccurrence,
  occurrencesBetween,
  previousOccurrence,
  statsFromSummary,
  type CivilDate,
  type RecurrenceRule,
} from '@/domain/calculations';
import type { AccentKey, Category, DayEvent } from '@/domain/models';
import { resolveLook, type ItemKind } from '@/features/common/look';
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

export const WIDGET_SNAPSHOT_VERSION = 1;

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
}

export interface WidgetActivity extends WidgetItemBase {
  kind: 'activity';
  lastDone: CivilDate | null;
  /** When the target says it's next due. */
  due: CivilDate | null;
}

export type WidgetItem = WidgetCountdown | WidgetSince | WidgetActivity;

export interface WidgetSnapshot {
  version: typeof WIDGET_SNAPSHOT_VERSION;
  /** The day it was made. */
  createdOn: CivilDate;
  accent: Shades<WidgetAccent>;
  /** Opens the app's "new countdown" screen, for an empty widget. */
  newLink: string;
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
}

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

export function buildWidgetSnapshot({ events, activities, categories, accent, today, link }: WidgetSnapshotInput): WidgetSnapshot {
  const categoryById = new Map(categories.map((category) => [category.id, category]));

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
    if (event.type === 'since') return { ...common, kind: 'since', start: event.eventDate };
    return {
      ...common,
      kind: 'countdown',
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
    items: [...eventItems, ...activityItems],
  };
}
