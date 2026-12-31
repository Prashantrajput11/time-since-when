import type { CustomerInfo } from 'react-native-purchases';

import type { Plan } from '@/services/purchases';

import { benefits, headline, orderPlans, outcomeCopy, outcomeOf, paywallSource, planCopy, proStatus } from '../paywall';

const info = {} as CustomerInfo;
const annual: Plan = { id: '$rc_annual', kind: 'annual', price: '₹499.00' };
const lifetime: Plan = { id: '$rc_lifetime', kind: 'lifetime', price: '₹799.00' };

describe('paywallSource', () => {
  it('knows the places the paywall opens from', () => {
    expect(paywallSource('widget')).toBe('widget');
    expect(paywallSource('limit')).toBe('limit');
    expect(paywallSource('onboarding')).toBe('onboarding');
  });

  it('treats anything else as Settings', () => {
    expect(paywallSource(undefined)).toBe('settings');
    expect(paywallSource('somewhere')).toBe('settings');
    expect(paywallSource(['widget'])).toBe('settings');
  });

  it('gives the limit its own headline', () => {
    expect(headline('limit').title).toBe('Track as many days as you like');
    expect(headline('widget').title).toBe('Put any design on your home screen');
    expect(headline('settings').title).toBe(headline('onboarding').title);
  });
});

describe('benefits', () => {
  const unlimited = (list: string[]) => list.some((line) => line.startsWith('Unlimited'));

  it('offers unlimited days only to an installation that has a limit', () => {
    expect(unlimited(benefits(false))).toBe(true);
    expect(unlimited(benefits(true))).toBe(false);
  });

  it('doesn’t promise unlimited before the installation is known', () => {
    expect(unlimited(benefits(null))).toBe(false);
  });
});

describe('plans', () => {
  it('puts lifetime first', () => {
    expect(orderPlans([annual, lifetime]).map((plan) => plan.kind)).toEqual(['lifetime', 'annual']);
    expect(orderPlans([lifetime, annual]).map((plan) => plan.kind)).toEqual(['lifetime', 'annual']);
  });

  it('leaves the list it was given alone', () => {
    const given = [annual, lifetime];
    orderPlans(given);
    expect(given).toEqual([annual, lifetime]);
  });

  it('uses the store’s price text as it is', () => {
    expect(planCopy(lifetime).price).toBe('₹799.00 once');
    expect(planCopy(annual).price).toBe('₹499.00 a year');
  });

  it('says how annual renews and is cancelled', () => {
    expect(planCopy(annual).note).toMatch(/Renews each year unless canceled/);
    expect(planCopy(annual).note).toMatch(/Google Play/);
  });

  it('names the button for the plan', () => {
    expect(planCopy(lifetime).action).toBe('Unlock lifetime Pro');
    expect(planCopy(annual).action).toBe('Subscribe annually');
  });
});

describe('proStatus', () => {
  it('says when the store hasn’t answered', () => {
    expect(proStatus({ kind: 'unknown' }, false)).toBe('Not checked yet');
  });

  it('says Free for free, and for Pro that has run out', () => {
    expect(proStatus({ kind: 'free', checkedAt: 1 }, false)).toBe('Free');
    expect(proStatus({ kind: 'pro', plan: 'subscription', checkedAt: 1, expiresAt: 2 }, false)).toBe('Free');
  });

  it('names lifetime and the yearly end date', () => {
    expect(proStatus({ kind: 'pro', plan: 'lifetime', checkedAt: 1, expiresAt: null }, true)).toBe('Lifetime');
    const yearly = proStatus({ kind: 'pro', plan: 'subscription', checkedAt: 1, expiresAt: new Date(2027, 11, 30, 12).getTime() }, true);
    expect(yearly).toMatch(/^Yearly, paid until /);
    expect(yearly).toMatch(/2027/);
  });
});

describe('outcomeOf', () => {
  it('unlocks only when the answer brings Pro', () => {
    expect(outcomeOf({ kind: 'done', info }, true, 'buy')).toEqual({ kind: 'unlocked' });
    expect(outcomeOf({ kind: 'done', info }, true, 'restore')).toEqual({ kind: 'unlocked' });
  });

  it('asks to check again, never to buy again, when a paid purchase hasn’t come through', () => {
    const outcome = outcomeOf({ kind: 'done', info }, false, 'buy');
    expect(outcome).toEqual({ kind: 'checking' });
    expect(outcomeCopy(outcome!).message).toMatch(/don’t buy again/);
  });

  it('says there was nothing to restore', () => {
    expect(outcomeOf({ kind: 'done', info }, false, 'restore')).toEqual({ kind: 'nothingToRestore' });
  });

  it('stays quiet when the user cancels or taps twice', () => {
    expect(outcomeOf({ kind: 'cancelled' }, false, 'buy')).toBeNull();
    expect(outcomeOf({ kind: 'busy' }, false, 'restore')).toBeNull();
  });

  it('passes on pending and already owned', () => {
    expect(outcomeOf({ kind: 'pending' }, false, 'buy')).toEqual({ kind: 'pending' });
    expect(outcomeOf({ kind: 'alreadyOwned' }, false, 'buy')).toEqual({ kind: 'alreadyOwned' });
  });

  it('offers a retry only where one can help', () => {
    const failed = (reason: 'offline' | 'store' | 'unavailable' | 'notAllowed' | 'other') =>
      outcomeOf({ kind: 'failed', reason, message: 'The store said no.' }, false, 'buy');
    expect(failed('offline')).toMatchObject({ kind: 'error', retry: true });
    expect(failed('store')).toMatchObject({ kind: 'error', retry: true });
    expect(failed('other')).toMatchObject({ kind: 'error', retry: true, message: 'The store said no.' });
    expect(failed('unavailable')).toMatchObject({ kind: 'error', retry: false });
    expect(failed('notAllowed')).toMatchObject({ kind: 'error', retry: false });
  });

  it('has words for every outcome', () => {
    for (const kind of ['unlocked', 'checking', 'pending', 'nothingToRestore', 'alreadyOwned'] as const) {
      const { title, message } = outcomeCopy({ kind });
      expect(title.length).toBeGreaterThan(0);
      expect(message.length).toBeGreaterThan(0);
    }
  });
});
