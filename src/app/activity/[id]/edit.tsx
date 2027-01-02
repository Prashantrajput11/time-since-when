import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/app-text';
import { Backdrop } from '@/components/backdrop';
import { TopBar } from '@/components/top-bar';
import { ActivityForm } from '@/features/activities/activity-form';
import { FormPlaceholder } from '@/features/common/form-parts';
import { useActivityDetail, useCategories } from '@/services/database';
import { screenPadding } from '@/theme';

export default function EditActivityScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useActivityDetail(id);
  const categories = useCategories();
  const close = () => router.back();

  if (detail.status === 'loading' || categories.status === 'loading') return <FormPlaceholder onClose={close} />;
  if (detail.status === 'error' || detail.data === null) {
    return (
      <Backdrop style={styles.screen}>
        <TopBar leading={{ icon: 'close', label: 'Close', onPress: close }} />
        <AppText tone="secondary" style={styles.message}>
          {detail.status === 'error' ? detail.error.message : 'This activity isn’t here any more.'}
        </AppText>
      </Backdrop>
    );
  }
  // Keyed by id so the form starts fresh if the route is reused for another activity.
  return (
    <ActivityForm
      key={id}
      original={detail.data.activity}
      categories={categories.status === 'ready' ? categories.data : []}
      lastDone={detail.data.occurrences[0]?.occurrenceDate ?? null}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  message: {
    padding: screenPadding,
  },
});
