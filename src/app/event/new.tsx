import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormPlaceholder } from '@/features/common/form-parts';
import { EventForm } from '@/features/events/event-form';
import { findEventIdea } from '@/features/ideas/ideas';
import { useCategories } from '@/services/database';

export default function NewEventScreen() {
  const router = useRouter();
  const { type, idea } = useLocalSearchParams<{ type?: string; idea?: string }>();
  const categories = useCategories();
  if (categories.status === 'loading') return <FormPlaceholder onClose={() => router.back()} />;
  return (
    <EventForm
      initialType={type === 'since' ? 'since' : 'countdown'}
      idea={findEventIdea(idea)}
      categories={categories.status === 'ready' ? categories.data : []}
    />
  );
}
