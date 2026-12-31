import type { AccessState } from './access-policy';

/** The entitlement that Pro's annual and lifetime products both unlock, in RevenueCat. */
export const PRO_ENTITLEMENT = 'pro';

/**
 * The parts of RevenueCat's CustomerInfo that decide access. Declared here so
 * this stays pure: the SDK's own objects fit it.
 */
export interface CustomerInfoLike {
  /** When RevenueCat answered, ISO 8601. */
  requestDate: string;
  entitlements: {
    active: Record<string, { isActive: boolean; expirationDate: string | null; verification?: string } | undefined>;
  };
}

const time = (iso: string | null) => {
  const ms = iso === null ? NaN : Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
};

/**
 * What a CustomerInfo means for this app. Pro only when the Pro entitlement is
 * active and its signature didn't fail; a subscription without a readable end
 * date can't be held offline, so it counts as checked just now and ending now.
 */
export function accessFromCustomerInfo(info: CustomerInfoLike, now: number): AccessState {
  const checkedAt = time(info.requestDate) ?? now;
  const entitlement = info.entitlements.active[PRO_ENTITLEMENT];
  if (!entitlement?.isActive || entitlement.verification === 'FAILED') return { kind: 'free', checkedAt };
  if (entitlement.expirationDate === null) return { kind: 'pro', plan: 'lifetime', checkedAt, expiresAt: null };
  return { kind: 'pro', plan: 'subscription', checkedAt, expiresAt: time(entitlement.expirationDate) ?? checkedAt };
}

/** The remembered state, back from storage; anything unreadable is `unknown`, never Pro. */
export function parseAccess(value: unknown): AccessState {
  if (typeof value !== 'object' || value === null) return { kind: 'unknown' };
  const stored = value as Record<string, unknown>;
  const checkedAt = stored.checkedAt;
  if (typeof checkedAt !== 'number' || !Number.isFinite(checkedAt)) return { kind: 'unknown' };
  if (stored.kind === 'free') return { kind: 'free', checkedAt };
  if (stored.kind !== 'pro') return { kind: 'unknown' };
  if (stored.plan === 'lifetime' && stored.expiresAt === null) return { kind: 'pro', plan: 'lifetime', checkedAt, expiresAt: null };
  if (stored.plan === 'subscription' && typeof stored.expiresAt === 'number' && Number.isFinite(stored.expiresAt)) {
    return { kind: 'pro', plan: 'subscription', checkedAt, expiresAt: stored.expiresAt };
  }
  return { kind: 'unknown' };
}
