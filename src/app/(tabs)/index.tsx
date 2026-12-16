import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Em } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChipGroup } from '@/components/chip-group';
import { Fab, FAB_CLEARANCE } from '@/components/fab';
import { Icon } from '@/components/icon';
import { IconBadge } from '@/components/icon-badge';
import { IconButton } from '@/components/icon-button';
import { ScreenHeader } from '@/components/screen';
import { SectionHeader } from '@/components/section-header';
import { useSnackbar } from '@/components/snackbar';
import { StatTiles } from '@/components/stat-tiles';
import { parseDate, type CivilDate } from '@/domain/calculations';
import type { Category } from '@/domain/models';
import { useActivityActions } from '@/features/activities/activity-actions';
import { ActivityCard } from '@/features/activities/activity-card';
import { useActivityMenu } from '@/features/activities/activity-menu';
import { describeActivity } from '@/features/activities/activity-view';
import { useLogSheet } from '@/features/activities/log-sheet';
import { BackupNoticeCard, RestoreCard } from '@/features/backup/backup-cards';
import { DEFAULT_LOOK, type ItemKind } from '@/features/common/look';
import { useEventActions } from '@/features/events/event-actions';
import { EventCard, FeaturedEventCard } from '@/features/events/event-card';
import { useEventMenu } from '@/features/events/event-menu';
import { describeEvent, waitProgress } from '@/features/events/event-view';
import { useCreateMenu } from '@/features/home/create-menu';
import { exampleActivity, exampleEvents } from '@/features/home/examples';
import { buildHomeList, type HomeFilter, type HomeItem } from '@/features/home/home-list';
import { HomeOptionsSheet, SORT_OPTIONS } from '@/features/home/home-options-sheet';
import { useToday } from '@/hooks/use-today';
import { formatLongDate, formatMonthName, formatWeekday } from '@/lib/format-date';
import { useActivities, useCategories, useEvents, usePreference } from '@/services/database';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'since', label: 'Since' },
  { value: 'activities', label: 'Activities' },
] as const satisfies readonly { value: HomeFilter; label: string }[];

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useTheme();
  const today = useToday();
  const events = useEvents();
  const activities = useActivities();
  const categories = useCategories();
  const [filter, setFilter] = useState<HomeFilter>('all');
  const [sort, setSort] = usePreference('homeSort');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const eventActions = useEventActions();
  const activityActions = useActivityActions();
  const snackbar = useSnackbar({ bottom: FAB_CLEARANCE });
  const eventMenu = useEventMenu({
    onArchived: (event) =>
      snackbar.show(`Archived “${event.title}”`, { label: 'Undo', onPress: () => void eventActions.setArchived(event, false) }),
  });
  const activityMenu = useActivityMenu({
    onArchived: (activity) =>
      snackbar.show(`Archived “${activity.title}”`, {
        label: 'Undo',
        onPress: () => void activityActions.setArchived(activity, false),
      }),
  });
  const logSheet = useLogSheet();
  const createMenu = useCreateMenu();

  const loadError = events.status === 'error' ? events.error : activities.status === 'error' ? activities.error : null;
  const ready = events.status === 'ready' && activities.status === 'ready';
  const categoryList = categories.status === 'ready' ? categories.data : [];
  const categoryOf = (id: string | null) => categoryList.find((category) => category.id === id);
  // A category deleted while it was the filter stops filtering.
  const filterCategory = categoryOf(categoryFilter);
  const filtering = filterCategory !== undefined || favouritesOnly;
  const list = buildHomeList(
    events.status === 'ready' ? events.data : [],
    activities.status === 'ready' ? activities.data : [],
    { filter, sort, categoryId: filterCategory?.id ?? null, favouritesOnly },
    today,
  );
  const clearFilters = () => {
    setCategoryFilter(null);
    setFavouritesOnly(false);
  };
  const logCounts = new Map(activities.status === 'ready' ? activities.data.map((a) => [a.activity.id, a.logs.count]) : []);
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });
  const openActivity = (id: string) => router.push({ pathname: '/activity/[id]', params: { id } });
  const featured = list.featured;

  const header = (
    <View style={styles.header}>
      <ScreenHeader
        kicker={formatWeekday(today)}
        title={
          <>
            {formatMonthName(today)} <Em>{parseDate(today).day}</Em>
          </>
        }
        titleLabel={formatLongDate(today)}
        headerAccessory={
          ready && !list.isEmpty ? (
            <View style={styles.headerButtons}>
              <IconButton icon="search" label="Search" background={colors.surfaceMuted} onPress={() => router.push('/search')} />
              <View>
                <IconButton
                  icon="tune"
                  label={filtering || sort !== 'smart' ? 'Sort and filter, changed' : 'Sort and filter'}
                  background={colors.surfaceMuted}
                  onPress={() => setOptionsOpen(true)}
                />
                {filtering || sort !== 'smart' ? (
                  <View style={[styles.badgeDot, { backgroundColor: accent.strong, borderColor: colors.background }]} />
                ) : null}
              </View>
            </View>
          ) : undefined
        }
      />
      {loadError ? (
        <Card>
          <AppText variant="title">Your days couldn’t be loaded</AppText>
          <AppText tone="secondary">{loadError.message}</AppText>
        </Card>
      ) : !ready ? null : list.isEmpty ? (
        <Welcome today={today} categoryOf={categoryOf} onAdd={createMenu.open} onIdeas={() => router.push('/ideas')} />
      ) : (
        <>
          <BackupNoticeCard items={list.stats.upcoming + list.stats.since + list.stats.activities} />
          <StatTiles
            items={[
              { label: 'Upcoming', value: list.stats.upcoming },
              { label: 'Since', value: list.stats.since },
              { label: 'Activities', value: list.stats.activities },
            ]}
          />
          <ChipGroup accessibilityLabel="Show" options={FILTERS} value={filter} onChange={setFilter} scroll />
          {filtering || sort !== 'smart' ? (
            <View style={styles.activeRow}>
              {sort !== 'smart' ? (
                <ActivePill
                  icon="sort"
                  label={SORT_OPTIONS.find((option) => option.value === sort)?.label ?? ''}
                  accessibilityLabel="Sort order, change"
                  onPress={() => setOptionsOpen(true)}
                />
              ) : null}
              {filterCategory ? (
                <ActivePill
                  icon={filterCategory.icon}
                  label={filterCategory.name}
                  removable
                  accessibilityLabel={`Showing ${filterCategory.name} only, remove filter`}
                  onPress={() => setCategoryFilter(null)}
                />
              ) : null}
              {favouritesOnly ? (
                <ActivePill
                  icon="favorite"
                  label="Favourites"
                  removable
                  accessibilityLabel="Showing favourites only, remove filter"
                  onPress={() => setFavouritesOnly(false)}
                />
              ) : null}
            </View>
          ) : null}
          {featured ? (
            <FeaturedEventCard
              view={featured}
              category={categoryOf(featured.event.categoryId)}
              kickerText={featured.state.kind === 'today' ? 'Today' : 'Next up'}
              progress={waitProgress(featured, today)}
              onPress={() => openEvent(featured.event.id)}
              onToggleFavourite={() => eventActions.toggleFavourite(featured.event)}
              onMore={() => eventMenu.open(featured.event)}
            />
          ) : null}
        </>
      )}
    </View>
  );

  const renderItem = ({ item }: { item: HomeItem }) => {
    if (item.kind === 'event') {
      const { event } = item.view;
      return (
        <EventCard
          view={item.view}
          category={categoryOf(event.categoryId)}
          onPress={() => openEvent(event.id)}
          onToggleFavourite={() => eventActions.toggleFavourite(event)}
          onMore={() => eventMenu.open(event)}
        />
      );
    }
    const { activity } = item.view;
    return (
      <ActivityCard
        view={item.view}
        category={categoryOf(activity.categoryId)}
        onPress={() => openActivity(activity.id)}
        onLog={() => logSheet.log(activity)}
        onToggleFavourite={() => activityActions.toggleFavourite(activity)}
        onMore={() => activityMenu.open(activity, logCounts.get(activity.id) ?? 0)}
      />
    );
  };

  const showTabEmpty = ready && !list.isEmpty && !featured && list.items.length === 0;
  const emptyState = !showTabEmpty ? undefined : filtering ? (
    <FilteredEmpty onClear={clearFilters} />
  ) : (
    <TabEmpty filter={filter} onCreate={createMenu.create} />
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={list.items}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyState}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl }]}
      />
      {/* The empty Home has its own buttons, which this would cover on a small phone. */}
      {ready && !list.isEmpty ? <Fab label="Add" onPress={createMenu.open} /> : null}
      {createMenu.sheet}
      {eventMenu.sheet}
      {activityMenu.sheet}
      {logSheet.sheet}
      <HomeOptionsSheet
        visible={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        sort={sort}
        onSortChange={setSort}
        categories={categoryList}
        categoryId={filterCategory?.id ?? null}
        onCategoryChange={setCategoryFilter}
        favouritesOnly={favouritesOnly}
        onFavouritesOnlyChange={setFavouritesOnly}
      />
      {snackbar.element}
    </View>
  );
}

/** A filter or sort in use, shown under the tabs. */
function ActivePill({
  icon,
  label,
  removable,
  accessibilityLabel,
  onPress,
}: {
  icon: string;
  label: string;
  removable?: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const { colors, accent } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={[styles.activePill, { backgroundColor: accent.tint }]}
    >
      <Icon name={icon} color={accent.strong} size={16} />
      <AppText variant="label" tone="accent">
        {label}
      </AppText>
      {removable ? <Icon name="close" color={accent.strong} size={16} /> : null}
    </Pressable>
  );
}

function FilteredEmpty({ onClear }: { onClear: () => void }) {
  return (
    <Card style={styles.empty}>
      <IconBadge icon="filter_alt_off" colour="stone" size={56} />
      <AppText variant="title" style={styles.centered}>
        Nothing matches these filters
      </AppText>
      <AppText tone="secondary" style={styles.centered}>
        Try another tab, or show everything again.
      </AppText>
      <Button label="Clear filters" icon="close" variant="secondary" onPress={onClear} />
    </Card>
  );
}

function Welcome({
  today,
  categoryOf,
  onAdd,
  onIdeas,
}: {
  today: CivilDate;
  categoryOf: (id: string | null) => Category | undefined;
  onAdd: () => void;
  onIdeas: () => void;
}) {
  const { accent } = useTheme();
  const [featured, ...rest] = exampleEvents(today).map((event) => describeEvent(event, today));
  const example = exampleActivity(today);
  const activity = describeActivity(example.activity, example.logs, today);
  return (
    <>
      <Card tint={accent.tint}>
        <AppText variant="kicker" tone="accent">
          Welcome
        </AppText>
        <AppText variant="heading">
          Every day that <Em>matters</Em>, in one place.
        </AppText>
        <AppText tone="secondary">
          Count down to rent day, trips and birthdays, count up from the moments that changed things, and keep track of
          what comes round again, like a pet’s vaccinations.
        </AppText>
        <View style={styles.welcomeButtons}>
          <Button label="Add your first one" icon="add" onPress={onAdd} />
          <Button label="Start from an idea" icon="lightbulb" variant="secondary" onPress={onIdeas} />
        </View>
      </Card>
      <RestoreCard />
      <View style={styles.examples}>
        <SectionHeader title="Examples" />
        <AppText variant="caption" tone="secondary" style={styles.note}>
          Yours will look like this.
        </AppText>
        <FeaturedEventCard
          view={featured}
          category={categoryOf(featured.event.categoryId)}
          kickerText="Next up"
          progress={waitProgress(featured, today)}
        />
        <ActivityCard view={activity} category={categoryOf(activity.activity.categoryId)} />
        {rest.map((view) => (
          <EventCard key={view.event.id} view={view} category={categoryOf(view.event.categoryId)} />
        ))}
      </View>
    </>
  );
}

const TAB_EMPTY: Record<Exclude<HomeFilter, 'all'>, { title: string; message: string; kind: ItemKind; cta: string }> = {
  upcoming: {
    title: 'Nothing coming up',
    message: 'Add a countdown to something you’re looking forward to.',
    kind: 'countdown',
    cta: 'Add a countdown',
  },
  since: {
    title: 'No days to count from yet',
    message: 'Add the day something began: a new job, a move, a first date.',
    kind: 'since',
    cta: 'Add a since day',
  },
  activities: {
    title: 'No activities yet',
    message: 'Keep track of things you do again and again: a haircut, a workout, watering the plants.',
    kind: 'activity',
    cta: 'Add an activity',
  },
};

function TabEmpty({ filter, onCreate }: { filter: HomeFilter; onCreate: (kind: ItemKind) => void }) {
  if (filter === 'all') return null;
  const copy = TAB_EMPTY[filter];
  const look = DEFAULT_LOOK[copy.kind];
  return (
    <Card style={styles.empty}>
      <IconBadge icon={look.icon} colour={look.colour} size={56} />
      <AppText variant="title" style={styles.centered}>
        {copy.title}
      </AppText>
      <AppText tone="secondary" style={styles.centered}>
        {copy.message}
      </AppText>
      <Button label={copy.cta} icon="add" variant="secondary" onPress={() => onCreate(copy.kind)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingBottom: FAB_CLEARANCE + spacing.xl,
    gap: spacing.md,
  },
  header: {
    gap: spacing.xl,
    marginBottom: spacing.xs,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  badgeDot: {
    position: 'absolute',
    pointerEvents: 'none',
    top: 6,
    right: 6,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
  activeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: -spacing.md,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.chip,
    overflow: 'hidden',
  },
  welcomeButtons: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  examples: {
    gap: spacing.md,
  },
  note: {
    paddingHorizontal: spacing.xs,
    marginTop: -spacing.sm,
  },
  empty: {
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
