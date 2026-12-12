import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { TopBar } from '@/components/top-bar';
import { FormPlaceholder } from '@/features/common/form-parts';
import { EventForm } from '@/features/events/event-form';
import { useCategories, useEvent } from '@/services/database';
import { screenPadding, useTheme } from '@/theme';

export default function EditEventScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const event = useEvent(id);
  const categories = useCategories();
  const close = () => router.back();

  if (event.status === 'loading' || categories.status === 'loading') return <FormPlaceholder onClose={close} />;
  if (event.status === 'error' || event.data === null) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <TopBar leading={{ icon: 'close', label: 'Close', onPress: close }} />
        <AppText tone="secondary" style={styles.message}>
          {event.status === 'error' ? event.error.message : 'This day isn’t here any more.'}
        </AppText>
      </View>
    );
  }
  // Keyed by id so the form starts fresh if the route is reused for another event.
  return <EventForm key={id} original={event.data} categories={categories.status === 'ready' ? categories.data : []} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  message: {
    padding: screenPadding,
  },
});
