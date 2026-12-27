import type { Category, EventType, IconName, PaletteKey } from '@/domain/models';

/** The three kinds of thing the app tracks. */
export type ItemKind = EventType | 'activity';

export interface Look {
  icon: IconName;
  colour: PaletteKey;
}

export const TITLE_MAX_LENGTH = 60;

/** Icons offered when creating or editing an item. */
export const ICON_CHOICES: readonly IconName[] = [
  'hourglass_top', 'history', 'cake', 'favorite', 'celebration', 'flight',
  'beach_access', 'home', 'work', 'school', 'fitness_center', 'directions_run',
  'hiking', 'pets', 'child_care', 'family_restroom', 'local_florist', 'spa',
  'restaurant', 'local_cafe', 'music_note', 'menu_book', 'sports_esports', 'savings',
  'directions_car', 'train', 'park', 'star', 'diamond', 'rocket_launch',
  'emoji_events', 'medical_services', 'palette', 'photo_camera', 'event', 'person',
  'restart_alt', 'content_cut', 'water_drop', 'build', 'cleaning_services', 'self_improvement',
  'pill', 'vaccines', 'stethoscope', 'dentistry', 'visibility', 'bed',
  'receipt_long', 'credit_card', 'bolt', 'shield', 'event_repeat', 'id_card',
];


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
