import { useLocalSearchParams } from 'expo-router';

import { EventDetailScreen } from '@/features/events/event-detail-screen';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EventDetailScreen id={id} />;
}
