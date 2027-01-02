import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Backdrop } from '@/components/backdrop';
import { Card } from '@/components/card';
import { ChipGroup } from '@/components/chip-group';
import { Icon } from '@/components/icon';
import { IconBadge } from '@/components/icon-badge';
import { IconButton } from '@/components/icon-button';
import type { Category } from '@/domain/models';
import { HomeItemRow, itemHref } from '@/features/common/item-row';
import { toItems } from '@/features/home/home-list';
import { useToday } from '@/hooks/use-today';
import { formatCount } from '@/lib/format-date';
import { useActivities, useCategories, useEvents } from '@/services/database';
import { fonts, radii, screenPadding, spacing, useTheme } from '@/theme';

import { search, type SearchType } from './search';

const TYPES = [
  { value: 'all', label: 'All' },
  { value: 'countdown', label: 'Countdowns' },
  { value: 'since', label: 'Since' },
  { value: 'activity', label: 'Activities' },
] as const satisfies readonly { value: SearchType; label: string }[];

export function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useTheme();
  const today = useToday();
  const events = useEvents();
  const activities = useActivities();
  const categories = useCategories();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [type, setType] = useState<SearchType>('all');
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const categoryList = categories.status === 'ready' ? categories.data : [];
  const categoryOf = (id: string | null) => categoryList.find((category) => category.id === id);
  const items = toItems(events.status === 'ready' ? events.data : [], activities.status === 'ready' ? activities.data : [], today);
  const results = search({ items, categories: categoryList, query, type, categoryId });
  const picked = categoryOf(categoryId);
  const searching = query.trim() !== '' || picked !== undefined;
  const ready = events.status === 'ready' && activities.status === 'ready';
  const usedCategories = categoryList.filter((category) => items.some((item) => item.categoryId === category.id));

  const header = (
    <View style={styles.header}>
      {picked ? (
        <View style={styles.pickedRow}>
          <AppText variant="caption" tone="secondary">
            In
          </AppText>
          <CategoryChip category={picked} selected onPress={() => setCategoryId(null)} />
        </View>
      ) : null}
      {results.categories.length > 0 ? (
        <View style={styles.group}>
          <AppText variant="kicker" tone="secondary">
            Categories
          </AppText>
          <View style={styles.chips}>
            {results.categories.map(({ category, count }) => (
              <CategoryChip key={category.id} category={category} count={count} onPress={() => setCategoryId(category.id)} />
            ))}
          </View>
        </View>
      ) : null}
      {searching && results.items.length > 0 ? (
        <AppText variant="kicker" tone="secondary" accessibilityLiveRegion="polite">
          {results.items.length === 1 ? '1 result' : `${formatCount(results.items.length)} results`}
        </AppText>
      ) : null}
    </View>
  );

  const empty = !ready ? undefined : !searching ? (
    <View style={styles.group}>
      <AppText tone="secondary">Find any countdown, since day or activity by its name or category.</AppText>
      {usedCategories.length > 0 ? (
        <>
          <AppText variant="kicker" tone="secondary" style={styles.browse}>
            Or browse a category
          </AppText>
          <View style={styles.chips}>
            {usedCategories.map((category) => (
              <CategoryChip key={category.id} category={category} onPress={() => setCategoryId(category.id)} />
            ))}
          </View>
        </>
      ) : null}
    </View>
  ) : (
    <Card style={styles.empty}>
      <IconBadge icon="search_off" colour="stone" size={56} />
      <AppText variant="title" style={styles.centered} accessibilityLiveRegion="polite">
        {query.trim() ? `Nothing matches “${query.trim()}”` : 'Nothing here yet'}
      </AppText>
      <AppText tone="secondary" style={styles.centered}>
        {type !== 'all' || picked ? 'Try All, or clear the category.' : 'Check the spelling, or try part of a word.'}
      </AppText>
    </Card>
  );

  return (
    <Backdrop style={[styles.screen, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.bar}>
        <IconButton icon="arrow_back" label="Back" onPress={() => router.back()} />
        {/* Outlined in the accent while it has the keyboard, so it's clear where typing goes. */}
        <View
          style={[
            styles.field,
            { backgroundColor: focused ? colors.surface : colors.surfaceMuted, borderColor: focused ? accent.strong : 'transparent' },
          ]}
        >
          <Icon name="search" color={focused ? accent.strong : colors.textSecondary} size={22} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search your days"
            placeholderTextColor={colors.textSecondary}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search"
            style={[styles.input, { color: colors.text }]}
          />
          {query ? <IconButton icon="close" label="Clear search" size={36} onPress={() => setQuery('')} /> : null}
        </View>
      </View>
      <View style={styles.types}>
        <ChipGroup accessibilityLabel="Show" options={TYPES} value={type} onChange={setType} scroll />
      </View>
      <FlatList
        data={searching ? results.items : []}
        keyExtractor={(item) => item.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <HomeItemRow item={item} category={categoryOf(item.categoryId)} onPress={() => router.push(itemHref(item))} />
        )}
      />
    </Backdrop>
  );
}

function CategoryChip({
  category,
  count,
  selected,
  onPress,
}: {
  category: Category;
  count?: number;
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors, palette } = useTheme();
  const swatch = palette[category.colour];
  const label = count === undefined ? category.name : `${category.name} · ${formatCount(count)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={selected ? `${category.name}, remove filter` : `Show ${category.name}${count === undefined ? '' : `, ${count} items`}`}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: swatch.tint }]}
    >
      <Icon name={category.icon} color={swatch.ink} size={18} />
      <AppText variant="label" style={{ color: swatch.ink }}>
        {label}
      </AppText>
      {selected ? <Icon name="close" color={swatch.ink} size={18} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: screenPadding,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    borderRadius: radii.chip,
    borderWidth: 2,
  },
  input: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 16,
    paddingVertical: spacing.sm,
  },
  types: {
    paddingHorizontal: screenPadding,
    paddingVertical: spacing.md,
  },
  content: {
    paddingHorizontal: screenPadding,
    gap: spacing.md,
  },
  header: {
    gap: spacing.lg,
  },
  group: {
    gap: spacing.md,
  },
  browse: {
    marginTop: spacing.md,
  },
  pickedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radii.chip,
    overflow: 'hidden',
  },
  empty: {
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
