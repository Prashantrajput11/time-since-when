/*
 * Who may do what: the one place the free limit and Pro are decided. Pure, so
 * the widgets' Kotlin can mirror it and tests can cover every case.
 * See docs/PRD-2.0.md §4 and §9.2.
 */

/** Countdowns, since days and activities that aren't archived. Logs and repeats don't count. */
export const FREE_ACTIVE_LIMIT = 5;

/** How long a subscription that has run out keeps working while it can't be checked (no network, store down). */
export const OFFLINE_GRACE_MS = 72 * 60 * 60 * 1000;

/** How far the phone's clock may be behind the last check before a subscription needs checking again. */
export const CLOCK_TOLERANCE_MS = 60 * 60 * 1000;

/**
 * What the store last said, as remembered on this phone. Only a check through
 * the purchases SDK makes it `pro`; never a tap on Buy.
 */
export type AccessState =
  /** Never checked: no network on the first launch, or purchases aren't set up. */
  | { kind: 'unknown' }
  | { kind: 'free'; checkedAt: number }
  | {
      kind: 'pro';
      plan: 'lifetime' | 'subscription';
      /** When the store answered (its clock, not the phone's), in ms. */
      checkedAt: number;
      /** When the subscription runs out, in ms; null for lifetime. */
      expiresAt: number | null;
    };

export const UNKNOWN_ACCESS: AccessState = { kind: 'unknown' };

/**
 * Whether `access` unlocks Pro at `now`. Lifetime holds until the store says
 * otherwise. A subscription holds until it runs out, plus a short grace while
 * it can't be checked, measured from when it ran out, so waiting offline
 * never stretches it. If the clock has gone back past the last check, it
 * needs checking again.
 */
export function hasPro(access: AccessState, now: number): boolean {
  if (access.kind !== 'pro') return false;
  if (access.expiresAt === null) return true;
  if (now < access.checkedAt - CLOCK_TOLERANCE_MS) return false;
  return now < access.expiresAt + OFFLINE_GRACE_MS;
}

export interface LimitContext {
  /** Off until Pro can be bought: then nobody has a limit. */
  limitEnabled: boolean;
  /** Ran Days Tracker before the limit; null when not decided yet, which counts as yes. */
  legacyUnlimited: boolean | null;
  pro: boolean;
}

/** The most active items allowed, or null for no limit. */
export function activeLimit({ limitEnabled, legacyUnlimited, pro }: LimitContext): number | null {
  if (!limitEnabled || legacyUnlimited !== false || pro) return null;
  return FREE_ACTIVE_LIMIT;
}

/** Whether one more active item fits. Only adding is ever limited: editing, logging, archiving and deleting never are. */
export function canAddActive(limit: number | null, activeCount: number): boolean {
  return limit === null || activeCount < limit;
}

/** Widget designs, card styles and share templates: free for everyone, or Pro to apply (anyone may preview). */
export type Tier = 'free' | 'pro';

export function canApply(tier: Tier, pro: boolean): boolean {
  return tier === 'free' || pro;
}

/** What a saved choice shows as: a Pro choice falls back to `free` when Pro has run out, and comes back with it. */
export function effectiveChoice<T>(chosen: T, tier: Tier, pro: boolean, free: T): T {
  return canApply(tier, pro) ? chosen : free;
}
