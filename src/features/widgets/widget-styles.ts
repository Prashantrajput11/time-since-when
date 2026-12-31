import { canApply, type Tier } from '@/features/pro/access-policy';

/*
 * The widget designs (docs/PRD-2.0.md §7). The widgets draw them in Kotlin
 * (modules/days-widgets, WidgetStyles.kt); the two lists are held together by a
 * shared fixture, modules/days-widgets/android/src/test/resources/widget-parity.json,
 * which both test suites read. Change all three together.
 */

/** Today's widgets, from before 2.0. A widget saved without a design keeps it. */
export const LEGACY_WIDGET_STYLE = 'legacy';

export const WIDGET_STYLE_IDS = [
  LEGACY_WIDGET_STYLE,
  'calendar_classic',
  'minimal',
  'retro_flip',
  'orbit',
  'memories',
  'ticket',
  'digital_lcd',
  'journey',
] as const;

export type WidgetStyleId = (typeof WIDGET_STYLE_IDS)[number];

/** What a Pro design shows as once Pro has run out. The choice itself is kept, and comes back with Pro. */
export const FREE_FALLBACK_STYLE: WidgetStyleId = 'calendar_classic';

/** What a new widget starts with. */
export const DEFAULT_NEW_STYLE: WidgetStyleId = 'calendar_classic';

export interface WidgetStyleInfo {
  id: WidgetStyleId;
  name: string;
  tier: Tier;
  /** One line for the gallery. */
  description: string;
  /** Takes the Background choice (paper, colour, see-through); the others bring their own. */
  usesBackground: boolean;
}

export const WIDGET_STYLES: readonly WidgetStyleInfo[] = [
  { id: 'legacy', name: 'Original', tier: 'free', description: 'The widget from before: big numbers on paper.', usesBackground: true },
  {
    id: 'calendar_classic',
    name: 'Calendar Classic',
    tier: 'free',
    description: 'A tear-off page with binder rings and a coloured strip.',
    usesBackground: true,
  },
  { id: 'minimal', name: 'Minimal', tier: 'free', description: 'One big number, a thin rule and room to breathe.', usesBackground: true },
  { id: 'retro_flip', name: 'Retro Flip', tier: 'pro', description: 'Split-flap tiles, one for each digit.', usesBackground: true },
  { id: 'orbit', name: 'Orbit', tier: 'pro', description: 'A ring that fills as the day comes closer.', usesBackground: true },
  { id: 'memories', name: 'Memories', tier: 'pro', description: 'Your cover photo behind the count.', usesBackground: false },
  { id: 'ticket', name: 'Ticket', tier: 'pro', description: 'A stub with a tear line and a printed stripe.', usesBackground: false },
  { id: 'digital_lcd', name: 'Digital LCD', tier: 'pro', description: 'Segment digits on a small screen.', usesBackground: false },
  { id: 'journey', name: 'Journey', tier: 'pro', description: 'A grid of dots that fills along the way.', usesBackground: true },
];

const BY_ID = new Map<string, WidgetStyleInfo>(WIDGET_STYLES.map((style) => [style.id, style]));

/** A design by id. Anything unknown (a newer app's design, a damaged setting) is the original look, never an error. */
export function widgetStyle(id: string | null | undefined): WidgetStyleInfo {
  return (id ? BY_ID.get(id) : undefined) ?? BY_ID.get(LEGACY_WIDGET_STYLE)!;
}

/** What a widget saved with `preferred` shows: the design itself, or the free fallback while Pro is off. */
export function effectiveWidgetStyle(preferred: string | null | undefined, pro: boolean): WidgetStyleId {
  const style = widgetStyle(preferred);
  return canApply(style.tier, pro) ? style.id : FREE_FALLBACK_STYLE;
}

/** The designs the gallery offers: Pro ones only once Pro is on sale. */
export function offeredWidgetStyles(proOffered: boolean): readonly WidgetStyleInfo[] {
  return proOffered ? WIDGET_STYLES : WIDGET_STYLES.filter((style) => style.tier === 'free');
}
