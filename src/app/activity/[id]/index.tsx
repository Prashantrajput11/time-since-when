import { useLocalSearchParams } from 'expo-router';

import { ActivityDetailScreen } from '@/features/activities/activity-detail-screen';

export default function ActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ActivityDetailScreen id={id} />;
}
