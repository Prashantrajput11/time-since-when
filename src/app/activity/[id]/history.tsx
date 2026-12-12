import { useLocalSearchParams } from 'expo-router';

import { ActivityHistoryScreen } from '@/features/activities/activity-history-screen';

export default function ActivityHistoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ActivityHistoryScreen id={id} />;
}
