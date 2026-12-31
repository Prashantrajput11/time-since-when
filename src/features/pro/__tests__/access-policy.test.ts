import {
  activeLimit,
  canAddActive,
  canApply,
  CLOCK_TOLERANCE_MS,
  effectiveChoice,
  FREE_ACTIVE_LIMIT,
  hasPro,
  OFFLINE_GRACE_MS,
  type AccessState,
} from '../access-policy';
import { accessFromCustomerInfo, parseAccess, PRO_ENTITLEMENT, type CustomerInfoLike } from '../entitlement';

const DAY = 24 * 60 * 60 * 1000;
const checkedAt = Date.parse('2027-03-01T10:00:00.000Z');

const subscription = (expiresAt: number): AccessState => ({ kind: 'pro', plan: 'subscription', checkedAt, expiresAt });
const lifetime: AccessState = { kind: 'pro', plan: 'lifetime', checkedAt, expiresAt: null };

describe('hasPro', () => {
  it('is never Pro without a check', () => {
    expect(hasPro({ kind: 'unknown' }, checkedAt)).toBe(false);
    expect(hasPro({ kind: 'free', checkedAt }, checkedAt)).toBe(false);
  });

  it('keeps lifetime offline, whatever the clock says', () => {
    expect(hasPro(lifetime, checkedAt + 400 * DAY)).toBe(true);
    expect(hasPro(lifetime, checkedAt - 400 * DAY)).toBe(true);
  });

  it('keeps a subscription until it runs out, then for the offline grace only', () => {
    const expiresAt = checkedAt + 30 * DAY;
    expect(hasPro(subscription(expiresAt), expiresAt - 1)).toBe(true);
    expect(hasPro(subscription(expiresAt), expiresAt + OFFLINE_GRACE_MS - 1)).toBe(true);
    expect(hasPro(subscription(expiresAt), expiresAt + OFFLINE_GRACE_MS)).toBe(false);
  });

  it('asks for a fresh check when the clock has gone back past the last one', () => {
    const access = subscription(checkedAt + 30 * DAY);
    expect(hasPro(access, checkedAt - CLOCK_TOLERANCE_MS + 1)).toBe(true);
    expect(hasPro(access, checkedAt - CLOCK_TOLERANCE_MS - 1)).toBe(false);
  });
});

describe('activeLimit', () => {
  it('limits only new free installations, and only once the limit is on', () => {
    expect(activeLimit({ limitEnabled: true, legacyUnlimited: false, pro: false })).toBe(FREE_ACTIVE_LIMIT);
    expect(activeLimit({ limitEnabled: false, legacyUnlimited: false, pro: false })).toBeNull();
    expect(activeLimit({ limitEnabled: true, legacyUnlimited: true, pro: false })).toBeNull();
    expect(activeLimit({ limitEnabled: true, legacyUnlimited: false, pro: true })).toBeNull();
  });

  it('counts an installation not yet sorted as old, so nobody is limited by mistake', () => {
    expect(activeLimit({ limitEnabled: true, legacyUnlimited: null, pro: false })).toBeNull();
  });

  it('allows the fifth item and stops the sixth', () => {
    expect(canAddActive(5, 4)).toBe(true);
    expect(canAddActive(5, 5)).toBe(false);
    // Restored past the limit: everything stays, nothing more is added.
    expect(canAddActive(5, 30)).toBe(false);
    expect(canAddActive(null, 30)).toBe(true);
  });
});

describe('Pro choices', () => {
  it('lets anyone apply free choices and only Pro apply Pro ones', () => {
    expect(canApply('free', false)).toBe(true);
    expect(canApply('pro', false)).toBe(false);
    expect(canApply('pro', true)).toBe(true);
  });

  it('shows a Pro choice as the free one after Pro runs out, and keeps it for when Pro comes back', () => {
    expect(effectiveChoice('retro_flip', 'pro', false, 'calendar_classic')).toBe('calendar_classic');
    expect(effectiveChoice('retro_flip', 'pro', true, 'calendar_classic')).toBe('retro_flip');
  });
});

describe('accessFromCustomerInfo', () => {
  const info = (entitlement?: { isActive: boolean; expirationDate: string | null; verification?: string }): CustomerInfoLike => ({
    requestDate: '2027-03-01T10:00:00.000Z',
    entitlements: { active: entitlement ? { [PRO_ENTITLEMENT]: entitlement } : {} },
  });
  const now = Date.parse('2027-03-01T10:00:05.000Z');

  it('reads lifetime and annual Pro, timed by the store', () => {
    expect(accessFromCustomerInfo(info({ isActive: true, expirationDate: null }), now)).toEqual(lifetime);
    expect(accessFromCustomerInfo(info({ isActive: true, expirationDate: '2028-03-01T10:00:00.000Z' }), now)).toEqual(
      subscription(Date.parse('2028-03-01T10:00:00.000Z')),
    );
  });

  it('is free without the entitlement, or when its signature failed', () => {
    expect(accessFromCustomerInfo(info(), now)).toEqual({ kind: 'free', checkedAt });
    expect(accessFromCustomerInfo(info({ isActive: true, expirationDate: null, verification: 'FAILED' }), now)).toEqual({
      kind: 'free',
      checkedAt,
    });
    expect(accessFromCustomerInfo(info({ isActive: false, expirationDate: null }), now)).toEqual({ kind: 'free', checkedAt });
  });

  it('ignores other entitlements', () => {
    const other: CustomerInfoLike = { ...info(), entitlements: { active: { other: { isActive: true, expirationDate: null } } } };
    expect(accessFromCustomerInfo(other, now).kind).toBe('free');
  });
});

describe('parseAccess', () => {
  it('reads back what was saved', () => {
    for (const access of [lifetime, subscription(checkedAt + DAY), { kind: 'free', checkedAt } as AccessState]) {
      expect(parseAccess(JSON.parse(JSON.stringify(access)))).toEqual(access);
    }
  });

  it('never turns something odd into Pro', () => {
    for (const odd of [null, 'pro', {}, { kind: 'pro', checkedAt }, { kind: 'pro', plan: 'lifetime', checkedAt, expiresAt: 5 }, { kind: 'pro', plan: 'subscription', checkedAt, expiresAt: null }]) {
      expect(parseAccess(odd)).toEqual({ kind: 'unknown' });
    }
  });
});
