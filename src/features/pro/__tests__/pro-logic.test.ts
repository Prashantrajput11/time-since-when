import type { Activity, DayEvent } from '@/domain/models';
import { toItems } from '@/features/home/home-list';
import type { ActivityWithLogs } from '@/services/database';
import type { StorePlan } from '@/services/purchases';

import { flipTiles, pickPaywallDay, polaroidCaption, SAMPLE_DAY, valueScale } from '../paywall-day';
import { buildPlanRows, COMPARISON, comparisonLabel, defaultPlanId, SAMPLE_PLANS, trimCents, yearlySaving } from '../pro-plans';

const plan = (kind: StorePlan['kind'], price: number, priceString: string, currencyCode = 'INR'): StorePlan => ({
  kind,
  id: `pro_${kind}`,
  price,
  priceString,
  currencyCode,
});

describe('plan rows', () => {
  it('lists monthly, yearly and lifetime in that order, whatever order the store gives', () => {
    const rows = buildPlanRows([plan('lifetime', 1499, '₹1,499.00'), plan('yearly', 799, '₹799.00'), plan('monthly', 149, '₹149.00')], 'en-IN');
    expect(rows.map((row) => row.name)).toEqual(['Monthly', 'Yearly', 'Lifetime']);
  });

  it('shows whole prices without cents, the yearly price per month and the saving', () => {
    const [monthly, yearly, lifetime] = buildPlanRows(SAMPLE_PLANS, 'en-IN');
    expect(monthly).toMatchObject({ price: '₹149', unit: '/month', sub: 'Cancel anytime', badge: null });
    expect(yearly).toMatchObject({ price: '₹799', unit: '/year', sub: 'Just ₹66.58 a month', badge: 'BEST VALUE · SAVE 55%' });
    expect(lifetime).toMatchObject({ price: '₹1,499', unit: 'once', sub: 'Pay once, yours for good' });
  });

  it('says how each plan is charged', () => {
    const [monthly, yearly, lifetime] = buildPlanRows(SAMPLE_PLANS, 'en-IN');
    expect(monthly.terms).toBe('₹149 today, then every month until you cancel in Google Play.');
    expect(yearly.terms).toBe('₹799 today, then once a year until you cancel in Google Play.');
    expect(lifetime.terms).toBe('One payment of ₹1,499. No subscription, nothing renews.');
  });

  it('keeps cents that matter and works in other currencies', () => {
    expect(trimCents('€7.99')).toBe('€7.99');
    expect(trimCents('7,00 €')).toBe('7 €');
    expect(trimCents('$24.00')).toBe('$24');
    const [, yearly] = buildPlanRows([plan('monthly', 2.99, '$2.99', 'USD'), plan('yearly', 14.99, '$14.99', 'USD')], 'en-US');
    expect(yearly.sub).toBe('Just $1.25 a month');
    expect(yearly.badge).toBe('BEST VALUE · SAVE 58%');
  });

  it('claims no saving it can’t work out', () => {
    expect(yearlySaving(undefined, plan('yearly', 799, '₹799'))).toBeNull();
    expect(yearlySaving(plan('monthly', 5, '$5', 'USD'), plan('yearly', 799, '₹799'))).toBeNull();
    expect(yearlySaving(plan('monthly', 50, '₹50'), plan('yearly', 799, '₹799'))).toBeNull();
    const [, yearly] = buildPlanRows([plan('monthly', 100, '₹100'), plan('yearly', 1150, '₹1,150')], 'en-IN');
    expect(yearly.badge).toBe('BEST VALUE');
  });

  it('starts on yearly, or the first plan without one', () => {
    expect(defaultPlanId(buildPlanRows(SAMPLE_PLANS))).toBe('sample-yearly');
    expect(defaultPlanId(buildPlanRows([plan('lifetime', 1499, '₹1,499'), plan('monthly', 149, '₹149')]))).toBe('pro_monthly');
    expect(defaultPlanId([])).toBeNull();
  });
});

describe('free and pro table', () => {
  it('reads well aloud', () => {
    expect(COMPARISON.map(comparisonLabel)).toEqual([
      'Widget designs: 7 in Free, 16 in Pro',
      'Gradient app themes: not in Free, included in Pro',
      'Your own photo: not in Free, included in Pro',
      'Stickers and fonts: not in Free, included in Pro',
      'Designs added later: not in Free, included in Pro',
    ]);
  });
});

const TODAY = '2026-12-11';
const STAMP = new Date(2026, 10, 20, 12).toISOString();

const event = (overrides: Partial<DayEvent>): DayEvent => ({
  id: overrides.title ?? 'id',
  title: 'Event',
  type: 'countdown',
  categoryId: null,
  eventDate: '2026-12-25',
  icon: null,
  colour: null,
  coverImageUri: null,
  recurrence: null,
  reminders: null,
  isFavourite: false,
  isArchived: false,
  createdAt: STAMP,
  updatedAt: STAMP,
  ...overrides,
});

const activity = (overrides: Partial<Activity>): ActivityWithLogs => ({
  activity: {
    id: overrides.title ?? 'activity',
    title: 'Activity',
    categoryId: null,
    icon: null,
    colour: null,
    targetInterval: null,
    reminders: null,
    isFavourite: false,
    isArchived: false,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  },
  logs: { count: 1, first: '2026-12-01', last: '2026-12-01' },
});

describe('the day the paywall shows', () => {
  it('uses the sample when there is nothing yet', () => {
    expect(pickPaywallDay([], [])).toBe(SAMPLE_DAY);
  });

  it('prefers the item it was opened for', () => {
    const items = toItems([event({ title: 'Goa', eventDate: '2026-12-20' })], [activity({ title: 'Haircut' })], TODAY);
    expect(pickPaywallDay(items, [], 'activity:Haircut')).toMatchObject({ title: 'Haircut', kind: 'activity', value: '10', own: true });
  });

  it('otherwise takes the soonest countdown, with its colour and photo', () => {
    const items = toItems(
      [
        event({ title: 'Together', type: 'since', eventDate: '2020-02-14' }),
        event({ title: 'Later', eventDate: '2027-03-01' }),
        event({ title: 'Soon', eventDate: '2026-12-20', colour: 'rose', coverImageUri: 'file:///cover.jpg' }),
      ],
      [],
      TODAY,
    );
    expect(pickPaywallDay(items, [])).toMatchObject({ title: 'Soon', value: '9', colour: 'rose', coverUri: 'file:///cover.jpg', kind: 'countdown' });
  });

  it('falls back to any item when no countdown is coming', () => {
    const items = toItems([event({ title: 'Together', type: 'since', eventDate: '2020-02-14' })], [], TODAY);
    expect(pickPaywallDay(items, [])).toMatchObject({ title: 'Together', kind: 'since' });
  });
});

describe('widget text', () => {
  it('shrinks longer values', () => {
    expect(valueScale('9')).toBe(1);
    expect(valueScale('30')).toBe(1);
    expect(valueScale('365')).toBe(0.8);
    expect(valueScale('2,492')).toBe(0.62);
    expect(valueScale('Not yet')).toBe(0.5);
  });

  it('gives the flip clock a tile per digit, or one tile for words', () => {
    expect(flipTiles('7')).toEqual(['0', '7']);
    expect(flipTiles('30')).toEqual(['3', '0']);
    expect(flipTiles('2,492')).toEqual(['2', '4', '9', '2']);
    expect(flipTiles('12,345')).toEqual(['12,345']);
    expect(flipTiles('Today')).toEqual(['Today']);
  });

  it('writes the Polaroid caption for each kind', () => {
    expect(polaroidCaption(SAMPLE_DAY)).toBe('30 days to Goa trip!');
    expect(polaroidCaption({ ...SAMPLE_DAY, value: '1' })).toBe('1 day to Goa trip!');
    expect(polaroidCaption({ ...SAMPLE_DAY, kind: 'since', title: 'Together', value: '2,492' })).toBe('Together: 2,492 days');
    expect(polaroidCaption({ ...SAMPLE_DAY, value: 'Today' })).toBe('Goa trip: today');
  });
});
