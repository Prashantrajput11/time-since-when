import type { CustomerInfo } from 'react-native-purchases';

import { WIDGET_STYLES } from '@/features/widgets/widget-styles';
import type { Plan } from '@/services/purchases';

import { benefits, HERO_START, headline, heroKey, nextHero, orderPlans, outcomeCopy, outcomeOf, paywallSource, planCopy, PREVIEW_PLANS, proStatus, type Benefit } from '../paywall';

const info = {} as CustomerInfo;
const annual: Plan = { id: '$rc_annual', kind: 'annual', price: '₹499.00', perMonth: '₹41.58' };
const lifetime: Plan = { id: '$rc_lifetime', kind: 'lifetime', price: '₹799.00', perMonth: null };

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

  it('gives the limit and the widgets their own headline', () => {
    const words = (source: Parameters<typeof headline>[0]) => `${headline(source).lead} ${headline(source).em}`;
    expect(words('limit')).toBe('Count every day that matters');
    expect(words('widget')).toBe('Make your home screen count');
    expect(words('onboarding')).toBe('Make every day uniquely yours');
    expect(words('settings')).toBe(words('onboarding'));
  });

  it('counts the designs it promises', () => {
    expect(headline('widget').subtitle).toMatch(/^6 new widget designs/);
  });
});

describe('benefits', () => {
  const unlimited = (list: Benefit[]) => list.some((benefit) => benefit.em === 'Unlimited');

  it('names every Pro design, and only those', () => {
    const [designs] = benefits(false);
    expect(designs.em).toBe('6');
    expect(designs.detail).toBe('Retro Flip, Orbit, Memories, Ticket, Digital LCD and Journey. Every size.');
  });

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
    expect(planCopy(lifetime)).toMatchObject({ price: '₹799.00', period: 'once' });
    expect(planCopy(annual)).toMatchObject({ price: '₹499.00', period: 'a year' });
    expect(planCopy(annual).note).toBe('₹41.58 a month, billed yearly');
  });

  it('says nothing about a month when the store doesn’t', () => {
    expect(planCopy({ ...annual, perMonth: null }).note).toBe('Billed once a year');
  });

  it('labels lifetime as one-time, and claims no saving', () => {
    expect(planCopy(lifetime).badge).toBe('One-time purchase');
    expect(planCopy(annual).badge).toBeNull();
    for (const plan of [lifetime, annual]) expect(JSON.stringify(planCopy(plan))).not.toMatch(/save|off|best|%/i);
  });

  it('says how annual renews and is cancelled, next to the button', () => {
    expect(planCopy(annual).terms).toBe('₹499.00 a year. Renews each year unless canceled. Manage or cancel in Google Play.');
    expect(planCopy(lifetime).terms).toBe('₹799.00 once. No subscription.');
  });

  it('has sample plans for test builds, lifetime first', () => {
    expect(orderPlans(PREVIEW_PLANS).map((plan) => plan.kind)).toEqual(['lifetime', 'annual']);
  });

  it('names the button for the plan', () => {
    expect(planCopy(lifetime).action).toBe('Unlock lifetime Pro');
    expect(planCopy(annual).action).toBe('Subscribe annually');
  });
});

describe('nextHero', () => {
  it('flips one slot at a time to the design that waited longest', () => {
    const next = nextHero(HERO_START);
    expect(next.slots).toEqual(['journey', 'orbit', 'ticket', 'digital_lcd']);
    expect(next.waiting).toEqual(['memories', 'retro_flip']);
    expect(nextHero(next).slots).toEqual(['journey', 'memories', 'ticket', 'digital_lcd']);
  });

  it('shows every Pro design, never one twice at once', () => {
    let state = HERO_START;
    const seen = new Set(state.slots);
    for (let i = 0; i < 12; i++) {
      state = nextHero(state);
      expect(new Set(state.slots).size).toBe(4);
      state.slots.forEach((design) => seen.add(design));
    }
    expect([...seen].sort()).toEqual(WIDGET_STYLES.filter((style) => style.tier === 'pro').map((style) => style.id).sort());
  });
});

describe('heroKey', () => {
  it('shows the user’s own days, round again when there are fewer than four', () => {
    expect([0, 1, 2, 3].map((slot) => heroKey(slot, ['event:1', 'activity:2']))).toEqual(['event:1', 'activity:2', 'event:1', 'activity:2']);
  });

  it('shows a different example in each slot when there are no days yet', () => {
    const keys = [0, 1, 2, 3].map((slot) => heroKey(slot, []));
    expect(new Set(keys).size).toBe(4);
    keys.forEach((key) => expect(key).toMatch(/^sample:/));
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
