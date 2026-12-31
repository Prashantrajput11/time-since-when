import { today as localToday } from '@/domain/calculations';
import type { IconName, PaletteKey } from '@/domain/models';
import { WIDGET_STYLES, type WidgetStyleId } from '@/features/widgets/widget-styles';
import { formatFullDate } from '@/lib/format-date';
import type { Plan, StoreResult } from '@/services/purchases';

import type { AccessState } from './access-policy';

/*
 * What the paywall says and does, kept pure so every store answer can be
 * tested (docs/PRD-2.0.md §9.3). No made-up prices, discounts or urgency:
 * prices are only ever the store's own text.
 */

/** Where the paywall was opened from: it changes the headline only. */
export type PaywallSource = 'widget' | 'limit' | 'onboarding' | 'settings';

export function paywallSource(value: unknown): PaywallSource {
  return value === 'widget' || value === 'limit' || value === 'onboarding' ? value : 'settings';
}

const PRO_DESIGNS = WIDGET_STYLES.filter((style) => style.tier === 'pro');

export interface Headline {
  /** The words before the highlighted last one. */
  lead: string;
  /** The last word, in the accent colour. */
  em: string;
  subtitle: string;
}

export function headline(source: PaywallSource): Headline {
  switch (source) {
    case 'widget':
      return { lead: 'Make your home screen', em: 'count', subtitle: `${PRO_DESIGNS.length} new widget designs, at every size, with your days in them.` };
    case 'limit':
      return { lead: 'Count every day that', em: 'matters', subtitle: 'Free keeps five active days. Pro has no limit.' };
    default:
      return { lead: 'Make every day uniquely', em: 'yours', subtitle: `${PRO_DESIGNS.length} new widget designs for the days that matter.` };
  }
}

/** 'A, B and C'. */
function listOf(names: readonly string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

export interface Benefit {
  icon: IconName;
  colour: PaletteKey;
  /** Highlighted, before the title: '6', 'Unlimited'. */
  em: string | null;
  title: string;
  detail: string;
}

/**
 * What Pro adds, for this phone. Only what's shipped, counted from what's shipped.
 * An installation that has always been unlimited isn't told it gains that.
 */
export function benefits(legacyUnlimited: boolean | null): Benefit[] {
  return [
    {
      icon: 'widgets',
      colour: 'sky',
      em: String(PRO_DESIGNS.length),
      title: 'new widget designs',
      detail: `${listOf(PRO_DESIGNS.map((design) => design.name))}. Every size.`,
    },
    ...(legacyUnlimited === false
      ? [
          {
            icon: 'all_inclusive',
            colour: 'coral',
            em: 'Unlimited',
            title: 'days',
            detail: 'As many countdowns, since days and activities as you like. Free keeps five.',
          } satisfies Benefit,
        ]
      : []),
    { icon: 'devices', colour: 'sage', em: null, title: 'Yours on every phone', detail: 'Restore it with the same Google Play account.' },
    { icon: 'favorite', colour: 'rose', em: null, title: 'No ads', detail: 'Pro is how Days Tracker keeps growing.' },
  ];
}

/** Lifetime first, as the default; then annual. Anything else the store sends is left out. */
export function orderPlans(plans: readonly Plan[]): Plan[] {
  const rank = (plan: Plan) => (plan.kind === 'lifetime' ? 0 : 1);
  return [...plans].sort((a, b) => rank(a) - rank(b));
}

/**
 * Sample plans for a test build's paywall (PAYWALL_PREVIEW), shown as samples.
 * The owner's planned Indian prices; never shown where the store can answer.
 */
export const PREVIEW_PLANS: readonly Plan[] = [
  { id: 'preview:lifetime', kind: 'lifetime', price: '₹799.00', perMonth: null },
  { id: 'preview:annual', kind: 'annual', price: '₹499.00', perMonth: '₹41.58' },
];

export interface PlanCopy {
  title: string;
  /** The store's price, as it is. */
  price: string;
  /** How often: 'once', 'a year'. */
  period: string;
  /** A label on the card, or null. Only facts: never a saving we can't show. */
  badge: string | null;
  /** One line on the card. */
  note: string;
  /** The button, named for the plan chosen. */
  action: string;
  /** Under the button: the price and how it's charged; the renewal terms for annual. */
  terms: string;
}

export function planCopy(plan: Plan): PlanCopy {
  return plan.kind === 'lifetime'
    ? {
        title: 'Lifetime',
        price: plan.price,
        period: 'once',
        badge: 'One-time purchase',
        note: 'Pay once. Pro is yours for good.',
        action: 'Unlock lifetime Pro',
        terms: `${plan.price} once. No subscription.`,
      }
    : {
        title: 'Yearly',
        price: plan.price,
        period: 'a year',
        badge: null,
        note: plan.perMonth ? `${plan.perMonth} a month, billed yearly` : 'Billed once a year',
        action: 'Subscribe annually',
        terms: `${plan.price} a year. Renews each year unless canceled. Manage or cancel in Google Play.`,
      };
}

/** The phone in the paywall's picture: four widgets, and the designs waiting their turn. */
export interface HeroState {
  slots: WidgetStyleId[];
  waiting: WidgetStyleId[];
  /** Which slot changes next. */
  turn: number;
}

export const HERO_START: HeroState = {
  slots: ['retro_flip', 'orbit', 'ticket', 'digital_lcd'],
  waiting: ['journey', 'memories'],
  turn: 0,
};

/** The made-up days previews show when there are none (Samples in WidgetPreview.kt), one for each slot. */
const SAMPLE_KEYS = ['sample:trip', 'sample:together', 'sample:birthday', 'sample:haircut'];

/** The day a slot shows: the user's own, in the widgets' order, or the examples when there are none yet. */
export function heroKey(slot: number, keys: readonly string[]): string {
  return keys.length > 0 ? keys[slot % keys.length] : SAMPLE_KEYS[slot % SAMPLE_KEYS.length];
}

/** One slot flips to the design that has waited longest, so all of them come round and none shows twice. */
export function nextHero({ slots, waiting, turn }: HeroState): HeroState {
  if (waiting.length === 0 || slots.length === 0) return { slots, waiting, turn };
  const slot = turn % slots.length;
  const [incoming, ...rest] = waiting;
  const next = slots.map((design, i) => (i === slot ? incoming : design));
  return { slots: next, waiting: [...rest, slots[slot]], turn: turn + 1 };
}

/** What Settings says about this phone's Pro. */
export function proStatus(access: AccessState, pro: boolean): string {
  if (access.kind !== 'pro' || !pro) return access.kind === 'unknown' ? 'Not checked yet' : 'Free';
  if (access.expiresAt === null) return 'Lifetime';
  return `Yearly, paid until ${formatFullDate(localToday(new Date(access.expiresAt)))}`;
}

/** What the paywall shows after a purchase or a restore. Null: nothing to say (cancelled, or a second tap). */
export type Outcome =
  | { kind: 'unlocked' }
  /** The store said yes but Pro isn't active yet: check again, never buy again. */
  | { kind: 'checking' }
  | { kind: 'pending' }
  /** A restore that found no Pro on this Google account. */
  | { kind: 'nothingToRestore' }
  /** Bought before on this account: restore it instead of paying again. */
  | { kind: 'alreadyOwned' }
  | { kind: 'error'; title: string; message: string; retry: boolean };

/**
 * A purchase's or a restore's result. `proNow` is whether the answer it brought
 * unlocks Pro: only that unlocks, never the tap itself.
 */
export function outcomeOf(result: StoreResult, proNow: boolean, action: 'buy' | 'restore'): Outcome | null {
  switch (result.kind) {
    case 'done':
      if (proNow) return { kind: 'unlocked' };
      return action === 'restore' ? { kind: 'nothingToRestore' } : { kind: 'checking' };
    case 'cancelled':
    case 'busy':
      return null;
    case 'pending':
      return { kind: 'pending' };
    case 'alreadyOwned':
      return { kind: 'alreadyOwned' };
    case 'failed':
      switch (result.reason) {
        case 'offline':
          return { kind: 'error', title: 'You’re offline', message: 'Connect to the internet and try again.', retry: true };
        case 'store':
          return { kind: 'error', title: 'Google Play didn’t answer', message: 'Try again in a moment.', retry: true };
        case 'unavailable':
          return { kind: 'error', title: 'Not available right now', message: 'This plan can’t be bought at the moment.', retry: false };
        case 'notAllowed':
          return {
            kind: 'error',
            title: 'Purchases aren’t allowed',
            message: 'This Google account or phone can’t make purchases. Check Google Play’s settings.',
            retry: false,
          };
        default:
          return { kind: 'error', title: 'Something went wrong', message: result.message, retry: true };
      }
  }
}

/** The words for an outcome. */
export function outcomeCopy(outcome: Outcome): { title: string; message: string } {
  switch (outcome.kind) {
    case 'unlocked':
      return { title: 'Pro is unlocked', message: 'Thank you! Every design is yours, and your widgets are updating.' };
    case 'checking':
      return {
        title: 'Checking your purchase',
        message: 'Google Play took the payment, but Pro hasn’t come through yet. Check again, or restore purchases. Please don’t buy again.',
      };
    case 'pending':
      return {
        title: 'Payment pending',
        message: 'Pro unlocks as soon as Google Play confirms the payment. You can keep using Days Tracker meanwhile.',
      };
    case 'nothingToRestore':
      return {
        title: 'Nothing to restore',
        message: 'There’s no Pro purchase on this Google Play account. If you bought it with another account, switch to it in Google Play and try again.',
      };
    case 'alreadyOwned':
      return { title: 'You already own Pro', message: 'Restore your purchase to bring it back on this phone.' };
    case 'error':
      return { title: outcome.title, message: outcome.message };
  }
}
