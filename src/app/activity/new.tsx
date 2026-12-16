import { useLocalSearchParams, useRouter } from 'expo-router';

import { ActivityForm } from '@/features/activities/activity-form';
import { FormPlaceholder } from '@/features/common/form-parts';
import { findActivityIdea } from '@/features/ideas/ideas';
import { useCategories } from '@/services/database';

export default function NewActivityScreen() {
  const router = useRouter();
  const { idea } = useLocalSearchParams<{ idea?: string }>();
  const categories = useCategories();
  if (categories.status === 'loading') return <FormPlaceholder onClose={() => router.back()} />;
  return <ActivityForm idea={findActivityIdea(idea)} categories={categories.status === 'ready' ? categories.data : []} />;
}
