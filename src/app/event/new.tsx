import { useLocalSearchParams, useRouter } from 'expo-router';

import { FormPlaceholder } from '@/features/common/form-parts';
import { EventForm } from '@/features/events/event-form';
import { findEventIdea } from '@/features/ideas/ideas';
import { useTourFirstDay } from '@/features/onboarding/tour-first-day';
import { useCategories } from '@/services/database';

export default function NewEventScreen() {
  const router = useRouter();
  const { type, idea, tour } = useLocalSearchParams<{ type?: string; idea?: string; tour?: string }>();
  const categories = useCategories();
  const onCreated = useTourFirstDay(tour, 'event');
  if (categories.status === 'loading') return <FormPlaceholder onClose={() => router.back()} />;
  return (
    <EventForm
      initialType={type === 'since' ? 'since' : 'countdown'}
      idea={findEventIdea(idea)}
      categories={categories.status === 'ready' ? categories.data : []}
      onCreated={onCreated}
    />
  );
}
