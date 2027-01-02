import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PACKAGE_TYPE,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesError,
  type PurchasesPackage,
} from 'react-native-purchases';

/*
 * The only code that talks to RevenueCat (react-native-purchases), which talks to
 * Google Play Billing. Google Play decides who owns what; RevenueCat keeps the
 * receipts. Nothing here runs on iOS or the web, or in a build without a key.
 */

/** The RevenueCat entitlement that Pro's plans unlock. */
export const PRO_ENTITLEMENT = 'pro';

/** RevenueCat's public Google key (goog_…), from EXPO_PUBLIC_REVENUECAT_ANDROID_KEY in .env.local. */
const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '';

/** Whether Pro can be bought on this phone in this build. */
export const purchasesSupported = Platform.OS === 'android' && ANDROID_KEY.startsWith('goog_');

/**
 * Where Pro can't be bought, shows it anyway with sample prices, selling
 * nothing, so it can be tried: in development builds, and in test APKs built
 * with EXPO_PUBLIC_PRO_PREVIEW=1 (docs/RELEASE.md). Never set for Play.
 */
export const proPreview = !purchasesSupported && (__DEV__ || process.env.EXPO_PUBLIC_PRO_PREVIEW === '1');

export type StorePlanKind = 'monthly' | 'yearly' | 'lifetime';

/** One way to pay, with the price Google Play shows this user, in their currency. */
export interface StorePlan {
  kind: StorePlanKind;
  /** RevenueCat's package id: what purchasePlan() buys. */
  id: string;
  /** '₹799.00', as Google Play formats it. */
  priceString: string;
  price: number;
  currencyCode: string;
}

export type PurchaseOutcome =
  | { status: 'pro' }
  | { status: 'cancelled' }
  /** Paid with cash or a slow method: Google Play grants it once the money arrives. */
  | { status: 'pending' }
  | { status: 'failed'; message: string };

let configured = false;
let packages = new Map<string, PurchasesPackage>();
let managementUrl: string | null = null;

/** Call once at startup. Does nothing where purchases aren't supported. */
export function configurePurchases(): void {
  if (!purchasesSupported || configured) return;
  if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.WARN);
  Purchases.configure({ apiKey: ANDROID_KEY });
  configured = true;
}

const hasPro = (info: CustomerInfo) => {
  managementUrl = info.managementURL;
  return info.entitlements.active[PRO_ENTITLEMENT] !== undefined;
};

const KINDS: Partial<Record<PACKAGE_TYPE, StorePlanKind>> = {
  [PACKAGE_TYPE.MONTHLY]: 'monthly',
  [PACKAGE_TYPE.ANNUAL]: 'yearly',
  [PACKAGE_TYPE.LIFETIME]: 'lifetime',
};

/** The current offering's monthly, yearly and lifetime plans. Throws when the store can't be reached. */
export async function loadPlans(): Promise<StorePlan[]> {
  if (!purchasesSupported) return [];
  configurePurchases();
  const offerings = await Purchases.getOfferings();
  const available = offerings.current?.availablePackages ?? [];
  packages = new Map(available.map((pack) => [pack.identifier, pack]));
  return available.flatMap((pack) => {
    const kind = KINDS[pack.packageType];
    if (!kind) return [];
    const { priceString, price, currencyCode } = pack.product;
    return [{ kind, id: pack.identifier, priceString, price, currencyCode }];
  });
}

/** Whether this Google account owns Pro. RevenueCat answers from its cache when offline. */
export async function checkPro(): Promise<boolean> {
  if (!purchasesSupported) return false;
  configurePurchases();
  return hasPro(await Purchases.getCustomerInfo());
}

/** Calls back whenever ownership changes, e.g. after a purchase or a refund. Returns the unsubscribe. */
export function onProChange(listener: (pro: boolean) => void): () => void {
  if (!purchasesSupported) return () => {};
  configurePurchases();
  const onInfo = (info: CustomerInfo) => listener(hasPro(info));
  Purchases.addCustomerInfoUpdateListener(onInfo);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(onInfo);
  };
}

const isPurchasesError = (error: unknown): error is PurchasesError =>
  typeof error === 'object' && error !== null && 'code' in error && 'message' in error;

const failure = (error: unknown): PurchaseOutcome => {
  if (!isPurchasesError(error)) return { status: 'failed', message: 'Please try again.' };
  switch (error.code) {
    case PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR:
      return { status: 'cancelled' };
    case PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR:
      return { status: 'pending' };
    case PURCHASES_ERROR_CODE.NETWORK_ERROR:
      return { status: 'failed', message: 'Check your connection and try again.' };
    default:
      return { status: 'failed', message: error.message || 'Please try again.' };
  }
};

/** Opens Google Play's purchase sheet for one of loadPlans()'s plans. */
export async function purchasePlan(id: string): Promise<PurchaseOutcome> {
  const pack = packages.get(id);
  if (!pack) return { status: 'failed', message: 'That plan isn’t available right now. Please try again.' };
  try {
    const { customerInfo } = await Purchases.purchasePackage(pack);
    return hasPro(customerInfo) ? { status: 'pro' } : { status: 'pending' };
  } catch (error) {
    // Already owned on this Google account: restoring picks it up.
    if (isPurchasesError(error) && error.code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) {
      return (await restorePro().catch(() => false)) ? { status: 'pro' } : failure(error);
    }
    return failure(error);
  }
}

/** Asks Google Play for this account's purchases. True if one of them is Pro. */
export async function restorePro(): Promise<boolean> {
  if (!purchasesSupported) return false;
  configurePurchases();
  return hasPro(await Purchases.restorePurchases());
}

/** Google Play's page for cancelling or changing the subscription, once known. */
export const proManagementUrl = () => managementUrl;
