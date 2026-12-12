import { useRouter } from 'expo-router';

import { ActivityForm } from '@/features/activities/activity-form';
import { FormPlaceholder } from '@/features/common/form-parts';
import { useCategories } from '@/services/database';

export default function NewActivityScreen() {
  const router = useRouter();
  const categories = useCategories();
  if (categories.status === 'loading') return <FormPlaceholder onClose={() => router.back()} />;
  return <ActivityForm categories={categories.status === 'ready' ? categories.data : []} />;
}
