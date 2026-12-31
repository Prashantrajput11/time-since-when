import type { OnboardingState } from '@/services/database';

import { afterWidget, needsTour, offersPro, tourScreen, type TourFacts } from '../onboarding-flow';

const facts = (changes: Partial<TourFacts> = {}): TourFacts => ({ items: [], signedIn: false, widgetsSupported: true, offerPro: false, ...changes });
const at = (step: 'welcome' | 'intent' | 'widget', itemKey: string | null = null): OnboardingState => ({ status: 'inProgress', step, itemKey });

describe('needsTour', () => {
  it('sends new installations to the tour until it ends', () => {
    expect(needsTour({ status: 'notStarted' })).toBe(true);
    expect(needsTour(at('intent'))).toBe(true);
  });

  it('never sends older installations, or a tour that ended', () => {
    expect(needsTour({ status: 'existing' })).toBe(false);
    expect(needsTour({ status: 'completed', at: '' })).toBe(false);
    expect(needsTour({ status: 'skipped', at: '' })).toBe(false);
  });
});

describe('tourScreen', () => {
  it('starts with the welcome', () => {
    expect(tourScreen({ status: 'notStarted' }, facts())).toEqual({ kind: 'welcome' });
  });

  it('picks up at the step it was on', () => {
    expect(tourScreen(at('welcome'), facts())).toEqual({ kind: 'welcome' });
    expect(tourScreen(at('intent'), facts())).toEqual({ kind: 'intent' });
    expect(tourScreen(at('widget', 'event:a'), facts({ items: ['event:a'] }))).toEqual({ kind: 'widget', itemKey: 'event:a' });
  });

  it('carries on with a first day saved just before the app closed, instead of asking for another', () => {
    expect(tourScreen(at('intent'), facts({ items: ['activity:b'] }))).toEqual({ kind: 'widget', itemKey: 'activity:b' });
  });

  it('goes Home, with no paywall, when days came back from Google Drive', () => {
    const restored = facts({ items: ['event:a', 'event:b'], signedIn: true, offerPro: true });
    expect(tourScreen({ status: 'notStarted' }, restored)).toEqual({ kind: 'finish', to: 'home' });
    expect(tourScreen(at('intent'), restored)).toEqual({ kind: 'finish', to: 'home' });
  });

  it('keeps the widget step for a first day made after signing in', () => {
    expect(tourScreen(at('widget', 'event:a'), facts({ items: ['event:a'], signedIn: true }))).toEqual({ kind: 'widget', itemKey: 'event:a' });
  });

  it('goes Home, with no paywall, when the first day was deleted', () => {
    expect(tourScreen(at('widget', 'event:gone'), facts({ offerPro: true }))).toEqual({ kind: 'finish', to: 'home' });
  });

  it('uses the newest day when the saved one is gone but another exists', () => {
    expect(tourScreen(at('widget', 'event:gone'), facts({ items: ['event:new'] }))).toEqual({ kind: 'widget', itemKey: 'event:new' });
  });

  it('skips the widget step where widgets can’t be shown', () => {
    expect(tourScreen(at('widget', 'event:a'), facts({ items: ['event:a'], widgetsSupported: false }))).toEqual({ kind: 'finish', to: 'home' });
    expect(tourScreen(at('widget', 'event:a'), facts({ items: ['event:a'], widgetsSupported: false, offerPro: true }))).toEqual({
      kind: 'finish',
      to: 'pro',
    });
  });

  it('never shows the tour again once it ended', () => {
    expect(tourScreen({ status: 'completed', at: '' }, facts())).toEqual({ kind: 'finish', to: 'home' });
    expect(tourScreen({ status: 'existing' }, facts({ items: ['event:a'] }))).toEqual({ kind: 'finish', to: 'home' });
  });
});

describe('step 5', () => {
  const base = { proLaunched: true, purchasesSupported: true, legacyUnlimited: false, pro: false };

  it('offers Pro to a new installation where it’s on sale', () => {
    expect(offersPro(base)).toBe(true);
    expect(afterWidget({ offerPro: true })).toBe('pro');
  });

  it('doesn’t offer it otherwise', () => {
    expect(offersPro({ ...base, proLaunched: false })).toBe(false);
    expect(offersPro({ ...base, purchasesSupported: false })).toBe(false);
    expect(offersPro({ ...base, legacyUnlimited: true })).toBe(false);
    expect(offersPro({ ...base, legacyUnlimited: null })).toBe(false);
    expect(offersPro({ ...base, pro: true })).toBe(false);
    expect(afterWidget({ offerPro: false })).toBe('home');
  });
});
