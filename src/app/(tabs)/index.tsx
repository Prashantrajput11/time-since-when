import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LayoutAnimationConfig, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Em } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Fab, FAB_CLEARANCE } from '@/components/fab';
import { Icon } from '@/components/icon';
import { IconBadge } from '@/components/icon-badge';
import { IconButton } from '@/components/icon-button';
import { ScreenHeader } from '@/components/screen';
import { SectionHeader } from '@/components/section-header';
import { useSnackbar } from '@/components/snackbar';
import { parseDate, type CivilDate } from '@/domain/calculations';
import type { Activity, Category } from '@/domain/models';
import { useActivityActions } from '@/features/activities/activity-actions';
import { ActivityCard } from '@/features/activities/activity-card';
import { useActivityMenu } from '@/features/activities/activity-menu';
import { describeActivity } from '@/features/activities/activity-view';
import { useLogSheet } from '@/features/activities/log-sheet';
import { BackupNoticeCard, RestoreCard } from '@/features/backup/backup-cards';
import { CountUpContext } from '@/features/common/counter-motion';
import { DEFAULT_LOOK, type ItemKind } from '@/features/common/look';
import { useEventActions } from '@/features/events/event-actions';
import { EventCard, FeaturedEventCard } from '@/features/events/event-card';
import { useEventMenu } from '@/features/events/event-menu';
import { describeEvent, waitProgress } from '@/features/events/event-view';
import { useCreateMenu } from '@/features/home/create-menu';
import { exampleActivity, exampleEvents } from '@/features/home/examples';
import { buildHomeList, homeSections, type HomeFilter, type HomeItem } from '@/features/home/home-list';
import { HomeOptionsSheet, SORT_OPTIONS } from '@/features/home/home-options-sheet';
import { HomeTabs } from '@/features/home/home-tabs';
import { QuickStarts } from '@/features/home/quick-starts';
import { needsTour } from '@/features/onboarding/onboarding-flow';
import { StudioIntroCard } from '@/features/widgets/studio-intro-card';
import { useToday } from '@/hooks/use-today';
import { formatLongDate, formatMonthName, formatWeekday } from '@/lib/format-date';
import { useActivities, useCategories, useEvents, useOnboarding, usePreference, type OnboardingState } from '@/services/database';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

/** Between the two columns of pages. */
const GRID_GAP = spacing.md;
/** Scrolled this far, the + button drops its word. */
const SHRINK_FAB_AFTER = 48;

const MOVE = LinearTransition.duration(220);
const APPEAR = FadeIn.duration(220);
const SLIDE_IN = FadeInDown.duration(360);
const LEAVE = FadeOut.duration(150);
const SWITCH = FadeIn.duration(180);

/** How wide the list is, and each of its two columns of pages. */
function useGridWidths() {
  const { width } = useWindowDimensions();
  const full = width - 2 * screenPadding;
  return { full, column: Math.floor((full - GRID_GAP) / 2) };
}

/** The day Home's numbers last counted up, so they do it once a day. */
let countedUpOn: CivilDate | null = null;

/** True for the moment Home first shows its pages today. */
function useCountUpToday(today: CivilDate, ready: boolean) {
  const [countUp, setCountUp] = useState(() => countedUpOn !== today);
  useEffect(() => {
    if (!ready || !countUp) return;
    countedUpOn = today;
    // Pages that appear later (another tab) show their number straight away.
    const timer = setTimeout(() => setCountUp(false), 600);
    return () => clearTimeout(timer);
  }, [ready, countUp, today]);
  return ready && countUp;
}

/** A new installation starts with the first-run tour; everyone else, and the tour once it ends, gets Home. */
export default function HomeScreen() {
  const onboarding = useOnboarding();
  if (needsTour(onboarding)) return <Redirect href="/onboarding" />;
  return <HomeContent onboarding={onboarding.status} />;
}

function HomeContent({ onboarding }: { onboarding: OnboardingState['status'] }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useTheme();
  const widths = useGridWidths();
  const today = useToday();
  const events = useEvents();
  const activities = useActivities();
  const categories = useCategories();
  const [filter, setFilter] = useState<HomeFilter>('all');
  const [sort, setSort] = usePreference('homeSort');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const eventActions = useEventActions();
  const activityActions = useActivityActions();
  const snackbar = useSnackbar({ bottom: FAB_CLEARANCE });
  const eventMenu = useEventMenu({
    withFavourite: true,
    onArchived: (event) =>
      snackbar.show(`Archived “${event.title}”`, { label: 'Undo', onPress: () => void eventActions.setArchived(event, false) }),
  });
  const activityMenu = useActivityMenu({
    withFavourite: true,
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
  const countUp = useCountUpToday(today, ready);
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
  const sections = homeSections(list.items, sort);
  // Once the welcome has shown, the first saved page slides in where it was.
  const [welcomed, setWelcomed] = useState(false);
  if (ready && list.isEmpty && !welcomed) setWelcomed(true);

  const clearFilters = () => {
    setCategoryFilter(null);
    setFavouritesOnly(false);
  };
  const logCounts = new Map(activities.status === 'ready' ? activities.data.map((a) => [a.activity.id, a.logs.count]) : []);
  const openEvent = (id: string) => router.push({ pathname: '/event/[id]', params: { id } });
  const openActivity = (id: string) => router.push({ pathname: '/activity/[id]', params: { id } });
  const featured = list.featured;

  const logNow = async (activity: Activity) => {
    const id = await activityActions.logToday(activity, today);
    if (!id) return;
    snackbar.show(`Logged “${activity.title}”`, [
      { label: 'Undo', onPress: () => activityActions.undoLog(id) },
      { label: 'Add note', onPress: () => logSheet.addNote(activity, { id, occurrenceDate: today, note: null }) },
    ]);
  };

  const renderItem = (item: HomeItem) => {
    if (item.kind === 'event') {
      const { event } = item.view;
      return (
        <EventCard
          view={item.view}
          category={categoryOf(event.categoryId)}
          width={widths.column}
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
        width={widths.column}
        onPress={() => openActivity(activity.id)}
        onLog={() => void logNow(activity)}
        onLogWithDetails={() => logSheet.log(activity)}
        onToggleFavourite={() => activityActions.toggleFavourite(activity)}
        onMore={() => activityMenu.open(activity, logCounts.get(activity.id) ?? 0)}
      />
    );
  };

  const showTabEmpty = ready && !list.isEmpty && !featured && list.items.length === 0;
  const changed = filtering || sort !== 'smart';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        scrollEventThrottle={32}
        onScroll={(event) => {
          const past = event.nativeEvent.contentOffset.y > SHRINK_FAB_AFTER;
          if (past !== scrolled) setScrolled(past);
        }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl }]}
      >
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
                    label={changed ? 'Sort and filter, changed' : 'Sort and filter'}
                    background={colors.surfaceMuted}
                    onPress={() => setOptionsOpen(true)}
                  />
                  {changed ? <View style={[styles.badgeDot, { backgroundColor: accent.strong, borderColor: colors.background }]} /> : null}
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
          <Welcome today={today} widths={widths} categoryOf={categoryOf} onAdd={createMenu.open} />
        ) : (
          <>
            <BackupNoticeCard items={list.stats.upcoming + list.stats.since + list.stats.activities} />
            {onboarding === 'existing' ? <StudioIntroCard /> : null}
            <HomeTabs value={filter} stats={list.stats} onChange={setFilter} />
            {changed ? (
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
            <CountUpContext value={countUp}>
              {/* A new key per tab and order, so switching fades the list in. */}
              <Animated.View key={`${filter}:${sort}`} entering={SWITCH} style={styles.list}>
                <LayoutAnimationConfig skipEntering={!welcomed}>
                  {featured ? (
                    <Animated.View key={featured.event.id} entering={welcomed ? SLIDE_IN : APPEAR} exiting={LEAVE} layout={MOVE}>
                      <FeaturedEventCard
                        view={featured}
                        category={categoryOf(featured.event.categoryId)}
                        width={widths.full}
                        kickerText={featured.state.kind === 'today' ? 'Today' : 'Next up'}
                        progress={waitProgress(featured, today)}
                        onPress={() => openEvent(featured.event.id)}
                        onToggleFavourite={() => eventActions.toggleFavourite(featured.event)}
                        onMore={() => eventMenu.open(featured.event)}
                      />
                    </Animated.View>
                  ) : null}
                  {sections.map((section) => (
                    <Animated.View key={section.key} layout={MOVE} entering={APPEAR} exiting={LEAVE} style={styles.section}>
                      {section.title ? <SectionHeader title={section.title} count={section.items.length} /> : null}
                      <View style={styles.grid}>
                        {section.items.map((item) => (
                          <Animated.View
                            key={item.key}
                            layout={MOVE}
                            entering={welcomed ? SLIDE_IN : APPEAR}
                            exiting={LEAVE}
                            style={[styles.cell, { width: widths.column }]}
                          >
                            {renderItem(item)}
                          </Animated.View>
                        ))}
                      </View>
                    </Animated.View>
                  ))}
                </LayoutAnimationConfig>
                {showTabEmpty ? (
                  filtering ? (
                    <FilteredEmpty onClear={clearFilters} />
                  ) : (
                    <TabEmpty filter={filter} onCreate={createMenu.create} />
                  )
                ) : null}
              </Animated.View>
            </CountUpContext>
          </>
        )}
      </ScrollView>
      {/* The empty Home has its own buttons, which this would cover on a small phone. */}
      {ready && !list.isEmpty ? <Fab label="Add" extended={!scrolled} onPress={createMenu.open} /> : null}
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

/** The first Home: a blank page to fill, six quick starts, restore, and two example pages. */
function Welcome({
  today,
  widths,
  categoryOf,
  onAdd,
}: {
  today: CivilDate;
  widths: { full: number; column: number };
  categoryOf: (id: string | null) => Category | undefined;
  onAdd: () => void;
}) {
  const { colors } = useTheme();
  const [rent] = exampleEvents(today).map((event) => describeEvent(event, today));
  const example = exampleActivity(today);
  const activity = describeActivity(example.activity, example.logs, today);
  return (
    <>
      {/* A blank page, waiting for the first day. */}
      <View style={[styles.blankPage, { borderColor: colors.textTertiary }]}>
        <AppText variant="kicker" tone="accent">
          Your first page
        </AppText>
        <AppText variant="heading">
          Every day that <Em>matters</Em>, in one place.
        </AppText>
        <AppText tone="secondary">
          Count down to trips and birthdays, count up from the moments that changed things, and keep track of what comes round
          again.
        </AppText>
        <View style={styles.welcomeButton}>
          <Button label="Add your first day" icon="add" onPress={onAdd} />
        </View>
      </View>
      <QuickStarts width={widths.full} />
      <RestoreCard />
      <View style={styles.examples}>
        <SectionHeader title="Examples" />
        <AppText variant="caption" tone="secondary" style={styles.note}>
          Yours will look like this.
        </AppText>
        <View style={styles.grid}>
          <View style={[styles.cell, { width: widths.column }]}>
            <EventCard view={rent} category={categoryOf(rent.event.categoryId)} width={widths.column} />
          </View>
          <View style={[styles.cell, { width: widths.column }]}>
            <ActivityCard view={activity} category={categoryOf(activity.activity.categoryId)} width={widths.column} />
          </View>
        </View>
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
    gap: spacing.lg,
  },
  list: {
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
    rowGap: spacing.lg,
  },
  cell: {
    // Pages in a row share the tallest one's height.
    alignSelf: 'stretch',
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
  blankPage: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radii.page,
    padding: spacing.xl,
    gap: spacing.md,
  },
  welcomeButton: {
    marginTop: spacing.sm,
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
