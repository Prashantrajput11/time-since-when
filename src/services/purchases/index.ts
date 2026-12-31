import { Platform } from 'react-native';
import Purchases, {
  DEVICE_IDENTIFIER_COLLECTION_MODE,
  PACKAGE_TYPE,
  type CustomerInfo,
  type CustomerInfoUpdateListener,
  type PurchasesPackage,
} from 'react-native-purchases';

import { failureFromError, type PurchaseFailure } from './purchase-outcome';

export { canRetry, type PurchaseFailure } from './purchase-outcome';

/*
 * The only code that talks to RevenueCat (`react-native-purchases`): buying
 * Pro, restoring it and hearing what the store says. Nothing here unlocks
 * anything; `src/features/pro` decides what a CustomerInfo means.
 */

/** RevenueCat's public Google SDK key ("goog_…"), set at build time. Public by design, but never a secret key. */
const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '';

/** Android only, and only in builds with a key: elsewhere Pro can't be bought and every call is a no-op. */
export const purchasesSupported = Platform.OS === 'android' && API_KEY.startsWith('goog_');

let configured = false;

function ready(): boolean {
  if (!purchasesSupported) return false;
  if (!configured) {
    Purchases.configure({
      apiKey: API_KEY,
      // An anonymous RevenueCat id, and no advertising id or other device identifiers sent on its own.
      deviceIdentifierCollectionMode: DEVICE_IDENTIFIER_COLLECTION_MODE.MANUAL_ONLY,
    });
    configured = true;
  }
  return true;
}

/** The store's answer: cached by the SDK, so this works offline once it has answered before. Null when unsupported. */
export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  return ready() ? Purchases.getCustomerInfo() : null;
}

/** Calls `listener` whenever the SDK learns something new. Returns the unsubscribe. */
export function onCustomerInfo(listener: (info: CustomerInfo) => void): () => void {
  if (!ready()) return () => {};
  const wrapped: CustomerInfoUpdateListener = (info) => listener(info);
  Purchases.addCustomerInfoUpdateListener(wrapped);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(wrapped);
  };
}

export interface Plan {
  /** RevenueCat's package id, for `buy`. */
  id: string;
  kind: 'annual' | 'lifetime';
  /** The store's own price text, in the user's currency: never a price of ours. */
  price: string;
  /** The store's price spread over a month, for annual ('₹41.58'); null when it doesn't say. */
  perMonth: string | null;
}

let packages = new Map<string, PurchasesPackage>();

/** The annual and lifetime plans in the current offering, as the store prices them. Empty when unavailable. */
export async function getPlans(): Promise<Plan[]> {
  if (!ready()) return [];
  const offerings = await Purchases.getOfferings();
  const available = offerings.current?.availablePackages ?? [];
  const plans: Plan[] = [];
  const next = new Map<string, PurchasesPackage>();
  for (const pkg of available) {
    const kind = pkg.packageType === PACKAGE_TYPE.ANNUAL ? 'annual' : pkg.packageType === PACKAGE_TYPE.LIFETIME ? 'lifetime' : null;
    if (!kind) continue;
    next.set(pkg.identifier, pkg);
    plans.push({ id: pkg.identifier, kind, price: pkg.product.priceString, perMonth: kind === 'annual' ? (pkg.product.pricePerMonthString ?? null) : null });
  }
  packages = next;
  return plans;
}

export type StoreResult = { kind: 'done'; info: CustomerInfo } | PurchaseFailure;

let busy = false;

/** One purchase or restore at a time: a second tap while one runs gets `busy`, never a second charge. */
async function once(task: () => Promise<CustomerInfo>): Promise<StoreResult> {
  if (busy) return { kind: 'busy' };
  busy = true;
  try {
    return { kind: 'done', info: await task() };
  } catch (error) {
    return failureFromError(error);
  } finally {
    busy = false;
  }
}

/** Opens Google's purchase sheet for a plan from the last `getPlans`. The result says what the store now says; check it for Pro. */
export async function buy(planId: string): Promise<StoreResult> {
  const pkg = packages.get(planId);
  if (!ready() || !pkg) return { kind: 'failed', reason: 'unavailable', message: 'This plan isn’t available right now.' };
  return once(async () => (await Purchases.purchasePackage(pkg)).customerInfo);
}

/** Asks Google for this account's purchases. Only from a tap: it may show Google's sign-in. */
export async function restore(): Promise<StoreResult> {
  if (!ready()) return { kind: 'failed', reason: 'unavailable', message: 'Purchases aren’t available on this device.' };
  return once(() => Purchases.restorePurchases());
}

/** Google Play's subscriptions page, to change or cancel. */
export async function manageSubscriptions(): Promise<void> {
  if (ready()) await Purchases.showManageSubscriptions();
}
