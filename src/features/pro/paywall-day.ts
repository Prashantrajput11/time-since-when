import type { Category, PaletteKey } from '@/domain/models';
import { resolveLook, type ItemKind } from '@/features/common/look';
import { compareItems, type HomeItem } from '@/features/home/home-list';

/*
 * The day the paywall draws its widgets with: the one just saved, or the user's
 * next countdown, so they see their own day in the Pro designs.
 */

export interface PaywallDay {
  title: string;
  /** '30', '2,492', 'Today', 'Not yet'. */
  value: string;
  /** 'days left', 'days since'. */
  unit: string;
  /** 'Mon, 1 Feb' or 'Since 14 Feb 2020'. */
  dateLabel: string;
  colour: PaletteKey;
  coverUri: string | null;
  kind: ItemKind;
  /** False for the sample shown when there is nothing of the user's yet. */
  own: boolean;
}

export const SAMPLE_DAY: PaywallDay = {
  title: 'Goa trip',
  value: '30',
  unit: 'days left',
  dateLabel: 'Mon, 1 Feb',
  colour: 'sky',
  coverUri: null,
  kind: 'countdown',
  own: false,
};

function toDay(item: HomeItem, categories: readonly Category[]): PaywallDay {
  const category = categories.find((c) => c.id === item.categoryId);
  if (item.kind === 'event') {
    const { event, value, unit, stripLabel } = item.view;
    return {
      title: event.title,
      value,
      unit,
      dateLabel: stripLabel,
      colour: resolveLook(event, event.type, category).colour,
      coverUri: event.coverImageUri,
      kind: event.type,
      own: true,
    };
  }
  const { activity, value, unit, stripLabel } = item.view;
  return {
    title: activity.title,
    value,
    unit,
    dateLabel: stripLabel,
    colour: resolveLook(activity, 'activity', category).colour,
    coverUri: null,
    kind: 'activity',
    own: true,
  };
}

/** The item with `preferredKey` ('event:<id>'), else the first upcoming countdown in Home's order, else the first item. */
export function pickPaywallDay(items: readonly HomeItem[], categories: readonly Category[], preferredKey?: string): PaywallDay {
  const preferred = preferredKey ? items.find((item) => item.key === preferredKey) : undefined;
  if (preferred) return toDay(preferred, categories);
  const ordered = [...items].sort(compareItems);
  const next = ordered.find((item) => item.kind === 'event' && item.view.isUpcoming) ?? ordered[0];
  return next ? toDay(next, categories) : SAMPLE_DAY;
}

/** How much smaller than a short number a value draws, so 'Today' or '2,492' still fits a widget. */
export function valueScale(value: string): number {
  const length = value.length;
  if (length <= 2) return 1;
  if (length === 3) return 0.8;
  if (length <= 5) return 0.62;
  return 0.5;
}

/** The flip clock's tiles: one digit each, at least two, or the whole value on one tile when it's a word or very long. */
export function flipTiles(value: string): string[] {
  const digits = value.replace(/,/g, '');
  if (!/^\d+$/.test(digits) || digits.length > 4) return [value];
  return digits.padStart(2, '0').split('');
}

const isNumber = (value: string) => /^\d[\d,]*$/.test(value);

/** The Polaroid's handwritten line: '30 days to Goa trip!'. */
export function polaroidCaption({ title, value, kind }: PaywallDay): string {
  if (!isNumber(value)) return `${title}: ${value.toLowerCase()}`;
  const days = value === '1' ? 'day' : 'days';
  return kind === 'countdown' ? `${value} ${days} to ${title}!` : `${title}: ${value} ${days}`;
}
