/**
 * Whether Pro is on sale in this build. Until it is (docs/DAYS_TRACKER_2_ROADMAP.md):
 * - nothing is limited, and installations aren't sorted into old and new, so
 *   everyone who runs a build before it counts as old;
 * - the widget gallery offers only the free designs;
 * - no paywall opens.
 */
export const PRO_LAUNCHED = true;

/**
 * A test build's paywall shows sample plans, so its look can be checked on a phone
 * without Google Play's billing: set EXPO_PUBLIC_PAYWALL_PREVIEW=1 when building one
 * (docs/RELEASE.md). Never in a release: it has the RevenueCat key, and real plans win.
 */
export const PAYWALL_PREVIEW = process.env.EXPO_PUBLIC_PAYWALL_PREVIEW === '1';
