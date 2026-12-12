import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { IconBadge } from '@/components/icon-badge';
import { PillButton } from '@/components/pill-button';
import { TopBar } from '@/components/top-bar';
import { useActivityActions } from '@/features/activities/activity-actions';
import { HomeItemRow, itemHref } from '@/features/common/item-row';
import { useEventActions } from '@/features/events/event-actions';
import { toItems, type HomeItem } from '@/features/home/home-list';
import { useToday } from '@/hooks/use-today';
import { useArchive, useCategories } from '@/services/database';
import { screenPadding, spacing, useTheme } from '@/theme';

const archivedAt = (item: HomeItem) => (item.kind === 'event' ? item.view.event.updatedAt : item.view.activity.updatedAt);

export function ArchiveScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const today = useToday();
  const archive = useArchive();
  const categories = useCategories();
  const eventActions = useEventActions();
  const activityActions = useActivityActions();
  const categoryOf = (id: string | null) =>
    categories.status === 'ready' ? categories.data.find((category) => category.id === id) : undefined;

  const items =
    archive.status === 'ready'
      ? toItems(archive.data.events, archive.data.activities, today).sort((a, b) => (archivedAt(a) < archivedAt(b) ? 1 : -1))
      : [];
  const restore = (item: HomeItem) =>
    item.kind === 'event' ? eventActions.setArchived(item.view.event, false) : activityActions.setArchived(item.view.activity, false);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TopBar leading={{ icon: 'arrow_back', label: 'Back', onPress: () => router.back() }} title="Archive" />
      <FlatList
        data={items}
        keyExtractor={(item) => item.key}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        ListHeaderComponent={
          items.length > 0 ? (
            <AppText variant="caption" tone="secondary" style={styles.note}>
              Archived days are kept but hidden from Home, search and the calendar. Restore one to bring it back.
            </AppText>
          ) : undefined
        }
        ListEmptyComponent={
          archive.status === 'error' ? (
            <Card>
              <AppText tone="secondary">{archive.error.message}</AppText>
            </Card>
          ) : archive.status === 'ready' ? (
            <Card style={styles.empty}>
              <IconBadge icon="inventory_2" colour="stone" size={56} />
              <AppText variant="title" style={styles.centered}>
                Nothing archived
              </AppText>
              <AppText tone="secondary" style={styles.centered}>
                Archive something from its ⋮ menu to put it away without deleting it.
              </AppText>
            </Card>
          ) : undefined
        }
        renderItem={({ item }) => (
          <HomeItemRow
            item={item}
            category={categoryOf(item.categoryId)}
            onPress={() => router.push(itemHref(item))}
            trailing={
              <PillButton
                icon="unarchive"
                label="Restore"
                accessibilityLabel={`Restore ${item.title}`}
                onPress={() => void restore(item)}
              />
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  note: {
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.xs,
  },
  empty: {
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
