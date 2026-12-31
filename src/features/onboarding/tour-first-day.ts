import { useSQLiteContext } from 'expo-sqlite';

import { getOnboardingSync, saveOnboarding } from '@/services/database';

import { needsTour } from './onboarding-flow';

/**
 * For a form opened by the tour (`?tour=1`): once the first day is saved, notes it
 * so the tour moves on to the widget step with it, even if the app closes now.
 * Undefined outside the tour, so the form behaves as it always has.
 */
export function useTourFirstDay(tour: string | undefined, kind: 'event' | 'activity'): ((id: string) => Promise<void>) | undefined {
  const db = useSQLiteContext();
  if (tour !== '1') return undefined;
  return async (id) => {
    if (!needsTour(getOnboardingSync(db))) return;
    await saveOnboarding(db, { status: 'inProgress', step: 'widget', itemKey: `${kind}:${id}` });
  };
}
