import { today as localToday } from '@/domain/calculations';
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

export function headline(source: PaywallSource): { title: string; subtitle: string } {
  switch (source) {
    case 'widget':
      return { title: 'Put any design on your home screen', subtitle: 'Every Widget Studio design, at every size.' };
    case 'limit':
      return { title: 'Track as many days as you like', subtitle: 'Free keeps five active days. Pro has no limit.' };
    default:
      return { title: 'Make every day uniquely yours', subtitle: 'Widget designs for the days that matter.' };
  }
}

/**
 * What Pro adds, for this phone. Only what's shipped. An installation that has
 * always been unlimited isn't told it gains that.
 */
export function benefits(legacyUnlimited: boolean | null): string[] {
  return [
    'All eight Widget Studio designs: Retro Flip, Orbit, Memories, Ticket, Digital LCD and Journey, plus the free ones',
    ...(legacyUnlimited === false ? ['Unlimited active countdowns, since days and activities'] : []),
    'Comes back on a new phone with the same Google Play account (Restore purchases)',
  ];
}

/** Lifetime first, as the default; then annual. Anything else the store sends is left out. */
export function orderPlans(plans: readonly Plan[]): Plan[] {
  const rank = (plan: Plan) => (plan.kind === 'lifetime' ? 0 : 1);
  return [...plans].sort((a, b) => rank(a) - rank(b));
}

export interface PlanCopy {
  title: string;
  /** The store's price and how often. */
  price: string;
  /** What it is, in plain words; the renewal terms for annual. */
  note: string;
  /** The button, named for the plan chosen. */
  action: string;
}

export function planCopy(plan: Plan): PlanCopy {
  return plan.kind === 'lifetime'
    ? { title: 'Lifetime', price: `${plan.price} once`, note: 'One-time purchase. Pro, and what’s added to it, for good.', action: 'Unlock lifetime Pro' }
    : {
        title: 'Yearly',
        price: `${plan.price} a year`,
        note: 'Renews each year unless canceled. Manage or cancel in Google Play.',
        action: 'Subscribe annually',
      };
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
