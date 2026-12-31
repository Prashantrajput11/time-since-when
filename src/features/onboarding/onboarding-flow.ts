import type { OnboardingState } from '@/services/database';

/*
 * The first-run tour (docs/PRD-2.0.md §6), as pure rules: which screen to show
 * from what's stored, so a tour cut short (the app closed, the phone restarted)
 * picks up where it was, and never makes a second first day.
 *
 * 1 Welcome → 2 What to track → 3 the usual form → 4 Put it on your home screen
 * → 5 Days Tracker Pro (only where it's on sale and the installation has the limit) → Home.
 */

/** Whether Home should send the user to the tour. */
export const needsTour = (state: OnboardingState) => state.status === 'notStarted' || state.status === 'inProgress';

export interface TourFacts {
  /** Every item's key ('event:<id>', 'activity:<id>'), newest first. */
  items: readonly string[];
  /** Signed in to Google: days on the phone before a first day was saved came from a backup. */
  signedIn: boolean;
  /** Whether this build can draw and add home-screen widgets. */
  widgetsSupported: boolean;
  /** Whether step 5 applies: see `offersPro`. */
  offerPro: boolean;
}

export type TourView =
  | { kind: 'welcome' }
  | { kind: 'intent' }
  | { kind: 'widget'; itemKey: string }
  /** The tour is over: mark it done, then leave for the paywall or Home. */
  | { kind: 'finish'; to: 'pro' | 'home' };

/** Step 5's rule: Pro is on sale here, this installation has the limit, and isn't Pro already. */
export function offersPro(options: { proLaunched: boolean; purchasesSupported: boolean; legacyUnlimited: boolean | null; pro: boolean }): boolean {
  return options.proLaunched && options.purchasesSupported && options.legacyUnlimited === false && !options.pro;
}

/** Where step 4 leads: the paywall only after a real first day. */
export const afterWidget = (facts: Pick<TourFacts, 'offerPro'>): 'pro' | 'home' => (facts.offerPro ? 'pro' : 'home');

export function tourScreen(state: OnboardingState, facts: TourFacts): TourView {
  if (!needsTour(state)) return { kind: 'finish', to: 'home' };
  const step = state.status === 'inProgress' ? state.step : 'welcome';
  const saved = state.status === 'inProgress' ? state.itemKey : null;
  const newest = facts.items[0] ?? null;

  if (step !== 'widget') {
    if (!newest) return { kind: step };
    // Days that came back from Google Drive: Home, with no upsell.
    if (facts.signedIn) return { kind: 'finish', to: 'home' };
    // The first day was saved but the app closed before the tour noted it: carry on with it, never ask for another.
  }

  const itemKey = saved && facts.items.includes(saved) ? saved : newest;
  // The first day was deleted meanwhile: nothing to put on a widget, and no paywall either.
  if (!itemKey) return { kind: 'finish', to: 'home' };
  if (!facts.widgetsSupported) return { kind: 'finish', to: afterWidget(facts) };
  return { kind: 'widget', itemKey };
}
