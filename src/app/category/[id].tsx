import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { TopBar } from '@/components/top-bar';
import { useCategoryCounts } from '@/features/categories/categories-screen';
import { CategoryForm } from '@/features/categories/category-form';
import { FormPlaceholder } from '@/features/common/form-parts';
import { useCategories } from '@/services/database';
import { screenPadding, useTheme } from '@/theme';

export default function EditCategoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const categories = useCategories();
  const counts = useCategoryCounts();
  const close = () => router.back();

  if (categories.status === 'loading') return <FormPlaceholder onClose={close} />;
  const category = categories.status === 'ready' ? categories.data.find((c) => c.id === id) : undefined;
  if (!category || !category.isCustom) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <TopBar leading={{ icon: 'close', label: 'Close', onPress: close }} />
        <AppText tone="secondary" style={styles.message}>
          {categories.status === 'error'
            ? categories.error.message
            : category
              ? 'Built-in categories can’t be changed.'
              : 'This category isn’t here any more.'}
        </AppText>
      </View>
    );
  }
  // Keyed by id so the form starts fresh if the route is reused for another category.
  return <CategoryForm key={id} original={category} categories={categories.status === 'ready' ? categories.data : []} itemCount={counts.get(id) ?? 0} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  message: {
    padding: screenPadding,
  },
});
