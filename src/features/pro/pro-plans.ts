import type { StorePlan, StorePlanKind } from '@/services/purchases';

/*
 * What the paywall says about each plan (docs/DECISIONS.md, "Days Tracker Pro").
 * Prices always come from Google Play, in the user's currency; nothing here
 * hard-codes one, except the samples a development build shows without a key.
 */

/** How many widget designs each tier has. Keep in step with the widget templates. */
export const FREE_DESIGNS = 7;
export const PRO_DESIGNS = 16;

export interface ComparisonRow {
  label: string;
  /** A count, or whether the tier has it. */
  free: string | boolean;
  pro: string | boolean;
}

export const COMPARISON: readonly ComparisonRow[] = [
  { label: 'Widget designs', free: String(FREE_DESIGNS), pro: String(PRO_DESIGNS) },
  { label: 'Gradient app themes', free: false, pro: true },
  { label: 'Your own photo', free: false, pro: true },
  { label: 'Stickers and fonts', free: false, pro: true },
  { label: 'Designs added later', free: false, pro: true },
];

/** For screen readers: 'Widget designs: 7 in Free, 16 in Pro'. */
export function comparisonLabel({ label, free, pro }: ComparisonRow): string {
  const say = (value: string | boolean, tier: string) =>
    typeof value === 'string' ? `${value} in ${tier}` : value ? `included in ${tier}` : `not in ${tier}`;
  return `${label}: ${say(free, 'Free')}, ${say(pro, 'Pro')}`;
}

export interface PlanRow {
  kind: StorePlanKind;
  id: string;
  name: string;
  /** Under the name: 'Just ₹66.58 a month'. */
  sub: string;
  /** '₹799' */
  price: string;
  /** '/year', '/month' or 'once'. */
  unit: string;
  /** On the yearly plan: 'BEST VALUE · SAVE 55%'. */
  badge: string | null;
  /** The line under the button once this plan is chosen. */
  terms: string;
}

const ORDER: readonly StorePlanKind[] = ['monthly', 'yearly', 'lifetime'];

/** Play's '₹799.00' as '₹799', while '7,99 €' stays: only whole amounts lose their cents. */
export const trimCents = (priceString: string) => priceString.replace(/[.,]00(?=\D*$)/, '');

/** An amount in the store's currency, for sums the store doesn't give, like a year's price per month. */
export function formatMoney(amount: number, currencyCode: string, locale?: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: currencyCode, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currencyCode} ${amount.toFixed(2)}`;
  }
}

/** Whole percent saved by paying yearly instead of twelve months, or null when it can't be compared. */
export function yearlySaving(monthly: StorePlan | undefined, yearly: StorePlan | undefined): number | null {
  if (!monthly || !yearly || monthly.currencyCode !== yearly.currencyCode || monthly.price <= 0) return null;
  const percent = Math.floor((1 - yearly.price / (monthly.price * 12)) * 100);
  return percent > 0 ? percent : null;
}

/** The store's plans as the paywall lists them: monthly, yearly, lifetime. */
export function buildPlanRows(plans: readonly StorePlan[], locale?: string): PlanRow[] {
  const byKind = new Map(plans.map((plan) => [plan.kind, plan]));
  const saving = yearlySaving(byKind.get('monthly'), byKind.get('yearly'));
  return ORDER.flatMap((kind): PlanRow[] => {
    const plan = byKind.get(kind);
    if (!plan) return [];
    const price = trimCents(plan.priceString);
    const base = { kind, id: plan.id, price };
    switch (kind) {
      case 'monthly':
        return [{ ...base, name: 'Monthly', sub: 'Cancel anytime', unit: '/month', badge: null, terms: `${price} today, then every month until you cancel in Google Play.` }];
      case 'yearly':
        return [
          {
            ...base,
            name: 'Yearly',
            sub: `Just ${formatMoney(plan.price / 12, plan.currencyCode, locale)} a month`,
            unit: '/year',
            badge: saving !== null && saving >= 10 ? `BEST VALUE · SAVE ${saving}%` : 'BEST VALUE',
            terms: `${price} today, then once a year until you cancel in Google Play.`,
          },
        ];
      case 'lifetime':
        return [{ ...base, name: 'Lifetime', sub: 'Pay once, yours for good', unit: 'once', badge: null, terms: `One payment of ${price}. No subscription, nothing renews.` }];
    }
  });
}

/** Yearly is chosen to begin with, when there is one. */
export function defaultPlanId(rows: readonly PlanRow[]): string | null {
  return (rows.find((row) => row.kind === 'yearly') ?? rows[0])?.id ?? null;
}

/** Shown only by development builds with no RevenueCat key, to check the design. Never sold. */
export const SAMPLE_PLANS: readonly StorePlan[] = [
  { kind: 'monthly', id: 'sample-monthly', priceString: '₹149.00', price: 149, currencyCode: 'INR' },
  { kind: 'yearly', id: 'sample-yearly', priceString: '₹799.00', price: 799, currencyCode: 'INR' },
  { kind: 'lifetime', id: 'sample-lifetime', priceString: '₹1,499.00', price: 1499, currencyCode: 'INR' },
];
