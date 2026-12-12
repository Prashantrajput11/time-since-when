import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormPlaceholder } from '@/features/common/form-parts';
import { EventForm } from '@/features/events/event-form';
import { useCategories } from '@/services/database';

export default function NewEventScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: string }>();
  const categories = useCategories();
  if (categories.status === 'loading') return <FormPlaceholder onClose={() => router.back()} />;
  return (
    <EventForm
      initialType={type === 'since' ? 'since' : 'countdown'}
      categories={categories.status === 'ready' ? categories.data : []}
    />
  );
}
