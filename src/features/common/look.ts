import type { Category, EventType, IconName, PaletteKey } from '@/domain/models';

/** The three kinds of thing the app tracks. */
export type ItemKind = EventType | 'activity';

export interface Look {
  icon: IconName;
  colour: PaletteKey;
}

export const TITLE_MAX_LENGTH = 60;

export const DEFAULT_LOOK: Record<ItemKind, Look> = {
  countdown: { icon: 'hourglass_top', colour: 'coral' },
  since: { icon: 'history', colour: 'lavender' },
  activity: { icon: 'restart_alt', colour: 'sage' },
};

/** What a new item looks like before the user picks: its category's look, else the kind's. */
export function defaultLook(kind: ItemKind, category?: Category): Look {
  return category ? { icon: category.icon, colour: category.colour } : DEFAULT_LOOK[kind];
}

/** An item's own icon and colour, falling back to its category's, then to the kind's. */
export function resolveLook(item: { icon: IconName | null; colour: PaletteKey | null }, kind: ItemKind, category?: Category): Look {
  const fallback = defaultLook(kind, category);
  return { icon: item.icon ?? fallback.icon, colour: item.colour ?? fallback.colour };
}
