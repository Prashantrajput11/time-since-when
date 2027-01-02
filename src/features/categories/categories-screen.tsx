import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Backdrop } from '@/components/backdrop';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { SectionHeader } from '@/components/section-header';
import { TopBar } from '@/components/top-bar';
import type { Category } from '@/domain/models';
import { ItemRow } from '@/features/common/item-row';
import { formatCount } from '@/lib/format-date';
import { useActivities, useCategories, useEvents } from '@/services/database';
import { screenPadding, spacing, useTheme } from '@/theme';

/** How many countdowns, since days and activities each category holds (archived ones left out). */
export function useCategoryCounts(): Map<string, number> {
  const events = useEvents();
  const activities = useActivities();
  const counts = new Map<string, number>();
  const ids = [
    ...(events.status === 'ready' ? events.data.map((event) => event.categoryId) : []),
    ...(activities.status === 'ready' ? activities.data.map(({ activity }) => activity.categoryId) : []),
  ];
  for (const id of ids) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

const itemsText = (n: number) => (n === 0 ? 'Empty' : n === 1 ? '1 item' : `${formatCount(n)} items`);

export function CategoriesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const categories = useCategories();
  const counts = useCategoryCounts();
  const list = categories.status === 'ready' ? categories.data : [];
  const custom = list.filter((category) => category.isCustom);
  const builtIn = list.filter((category) => !category.isCustom);
  const open = (category: Category) => router.push({ pathname: '/category/[id]', params: { id: category.id } });

  return (
    <Backdrop style={styles.screen}>
      <TopBar leading={{ icon: 'arrow_back', label: 'Back', onPress: () => router.back() }} title="Categories" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
        {categories.status === 'error' ? (
          <Card>
            <AppText tone="secondary">{categories.error.message}</AppText>
          </Card>
        ) : null}

        <View style={styles.section}>
          <SectionHeader title="Yours" />
          {custom.length === 0 && categories.status === 'ready' ? (
            <Card>
              <AppText tone="secondary">Make your own groups, like Garden or Side project. You can rename or delete them any time.</AppText>
            </Card>
          ) : (
            custom.map((category) => (
              <ItemRow
                key={category.id}
                look={category}
                title={category.name}
                caption={itemsText(counts.get(category.id) ?? 0)}
                accessibilityLabel={`${category.name}, ${itemsText(counts.get(category.id) ?? 0)}. Edit`}
                onPress={() => open(category)}
                trailing={<Icon name="chevron_right" color={colors.textSecondary} />}
              />
            ))
          )}
          <Button label="New category" icon="add" variant="secondary" onPress={() => router.push('/category/new')} />
        </View>

        <View style={styles.section}>
          <SectionHeader title="Built in" />
          <AppText variant="caption" tone="secondary" style={styles.note}>
            These come with the app and can’t be changed.
          </AppText>
          {builtIn.map((category) => (
            <ItemRow
              key={category.id}
              look={category}
              title={category.name}
              caption={itemsText(counts.get(category.id) ?? 0)}
              accessibilityLabel={`${category.name}, built in, ${itemsText(counts.get(category.id) ?? 0)}`}
            />
          ))}
        </View>
      </ScrollView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  note: {
    paddingHorizontal: spacing.xs,
    marginTop: -spacing.sm,
  },
});
