import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { ChipGroup } from '@/components/chip-group';
import { ToggleRow } from '@/components/toggle-row';
import type { Category } from '@/domain/models';
import type { HomeSort } from '@/services/database';
import { screenPadding, spacing, useTheme } from '@/theme';

export const SORT_OPTIONS = [
  { value: 'smart', label: 'Smart' },
  { value: 'name', label: 'A to Z' },
  { value: 'recent', label: 'Newest' },
] as const satisfies readonly { value: HomeSort; label: string }[];

const SORT_NOTES: Record<HomeSort, string> = {
  smart: 'Today first, then what’s coming soonest, activities, since days and finished countdowns.',
  name: 'By name. Favourites stay at the top.',
  recent: 'The ones you added last come first. Favourites stay at the top.',
};

const ALL = 'all';

interface HomeOptionsSheetProps {
  visible: boolean;
  onClose: () => void;
  sort: HomeSort;
  onSortChange: (sort: HomeSort) => void;
  categories: readonly Category[];
  categoryId: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  favouritesOnly: boolean;
  onFavouritesOnlyChange: (value: boolean) => void;
}

/** How Home is ordered (kept between visits) and what it shows (just for now). */
export function HomeOptionsSheet({
  visible,
  onClose,
  sort,
  onSortChange,
  categories,
  categoryId,
  onCategoryChange,
  favouritesOnly,
  onFavouritesOnlyChange,
}: HomeOptionsSheetProps) {
  const { colors } = useTheme();
  const changed = sort !== 'smart' || categoryId !== null || favouritesOnly;
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">
          Sort and filter
        </AppText>

        <View style={styles.group}>
          <AppText variant="kicker" tone="secondary">
            Sort by
          </AppText>
          <ChipGroup accessibilityLabel="Sort by" options={SORT_OPTIONS} value={sort} onChange={onSortChange} />
          <AppText variant="caption" tone="secondary">
            {SORT_NOTES[sort]}
          </AppText>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.group}>
          <AppText variant="kicker" tone="secondary">
            Category
          </AppText>
          <ChipGroup
            accessibilityLabel="Category"
            options={[
              { value: ALL, label: 'All' },
              ...categories.map((category) => ({ value: category.id, label: category.name, icon: category.icon })),
            ]}
            value={categoryId ?? ALL}
            onChange={(id) => onCategoryChange(id === ALL ? null : id)}
          />
        </View>

        <ToggleRow icon="favorite" label="Favourites only" value={favouritesOnly} onChange={onFavouritesOnlyChange} />
      </ScrollView>

      <View style={styles.footer}>
        {changed ? (
          <View style={styles.flex}>
            <Button
              label="Reset"
              variant="secondary"
              onPress={() => {
                onSortChange('smart');
                onCategoryChange(null);
                onFavouritesOnlyChange(false);
              }}
            />
          </View>
        ) : null}
        <View style={styles.flex}>
          <Button label="Done" onPress={onClose} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: {
    maxHeight: 520,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  group: {
    gap: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: screenPadding,
  },
  flex: {
    flex: 1,
  },
});
