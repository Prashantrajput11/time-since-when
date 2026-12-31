import { useLocalSearchParams, useRouter } from 'expo-router';

import { ActivityForm } from '@/features/activities/activity-form';
import { FormPlaceholder } from '@/features/common/form-parts';
import { findActivityIdea } from '@/features/ideas/ideas';
import { useTourFirstDay } from '@/features/onboarding/tour-first-day';
import { useCategories } from '@/services/database';

export default function NewActivityScreen() {
  const router = useRouter();
  const { idea, tour } = useLocalSearchParams<{ idea?: string; tour?: string }>();
  const categories = useCategories();
  const onCreated = useTourFirstDay(tour, 'activity');
  if (categories.status === 'loading') return <FormPlaceholder onClose={() => router.back()} />;
  return <ActivityForm idea={findActivityIdea(idea)} categories={categories.status === 'ready' ? categories.data : []} onCreated={onCreated} />;
}
