import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { useCelebrateOnce } from '@/components/celebration-burst';
import { IconButton } from '@/components/icon-button';
import { ProgressBar } from '@/components/progress-bar';
import { TopBar } from '@/components/top-bar';
import { calendarDifference, daysBetween, spanBreakdown, type CivilDate, type SpanBreakdown } from '@/domain/calculations';
import type { Category } from '@/domain/models';
import {
  ArchivedBanner,
  DetailCounter,
  DetailMissing,
  DetailPage,
  DetailRows,
  DetailSection,
  detailStyles,
  DetailTiles,
  useScrolledPastPage,
  type DetailTile,
} from '@/features/common/detail-parts';
import { resolveLook } from '@/features/common/look';
import { eventSource } from '@/features/reminders/reminder-plan';
import { ReminderSection } from '@/features/reminders/reminder-section';
import { useToday } from '@/hooks/use-today';
import {
  formatCount,
  formatDurationLong,
  formatDurationShort,
  formatFullDate,
  formatRelative,
  formatWeeks,
} from '@/lib/format-date';
import { useCategories, useEvent } from '@/services/database';
import { spacing, useTheme } from '@/theme';

import { useEventActions } from './event-actions';
import { useEventMenu } from './event-menu';
import { celebrates, describeEvent, describeRule, longDateLine, waitProgress, type EventView } from './event-view';
import { useEventShare } from './share-card';

export function EventDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const result = useEvent(id);
  const categories = useCategories();
  const today = useToday();
  const { colors } = useTheme();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const menu = useEventMenu({ onDeleted: back });

  if (result.status === 'loading') return <View style={[detailStyles.screen, { backgroundColor: colors.background }]} />;
  if (result.status === 'error' || result.data === null) {
    return (
      <DetailMissing error={result.status === 'error' ? result.error : undefined} onBack={back} onHome={() => router.replace('/')} />
    );
  }

  const view = describeEvent(result.data, today);
  const category = categories.status === 'ready' ? categories.data.find((c) => c.id === view.event.categoryId) : undefined;
  return (
    <View style={[detailStyles.screen, { backgroundColor: colors.background }]}>
      <Detail view={view} category={category} today={today} onBack={back} onMore={() => menu.open(view.event)} />
      {menu.sheet}
    </View>
  );
}

function Detail({
  view,
  category,
  today,
  onBack,
  onMore,
}: {
  view: EventView;
  category?: Category;
  today: CivilDate;
  onBack: () => void;
  onMore: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, palette, accent } = useTheme();
  const actions = useEventActions();
  const sharing = useEventShare();
  const { event } = view;
  const look = resolveLook(event, event.type, category);
  const swatch = palette[look.colour];
  const progress = waitProgress(view, today);
  const kicker = category ? `${view.typeLabel} · ${category.name}` : view.typeLabel;
  const scroll = useScrolledPastPage();
  const celebrate = useCelebrateOnce(`${event.id}:${today}`, celebrates(view, today));

  return (
    <>
      <TopBar
        leading={{ icon: 'arrow_back', label: 'Back', onPress: onBack }}
        title={event.title}
        scrolled={scroll.past}
        actions={
          <>
            <IconButton
              icon="favorite"
              label={event.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              selected={event.isFavourite}
              color={event.isFavourite ? accent.strong : colors.text}
              background={event.isFavourite ? accent.tint : undefined}
              onPress={() => actions.toggleFavourite(event)}
            />
            <IconButton icon="share" label="Share" onPress={() => sharing.share(event, category)} />
            <IconButton
              icon="edit"
              label="Edit"
              onPress={() => router.push({ pathname: '/event/[id]/edit', params: { id: event.id } })}
            />
            <IconButton icon="more_vert" label="More options" onPress={onMore} />
          </>
        }
      />
      <ScrollView
        onScroll={scroll.onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}
      >
        <View style={detailStyles.body}>
          {event.isArchived ? <ArchivedBanner onRestore={() => void actions.setArchived(event, false)} /> : null}
          <DetailPage
            colours={swatch}
            icon={look.icon}
            kicker={kicker}
            title={event.title}
            coverUri={event.coverImageUri}
            onLayout={scroll.onPageLayout}
          >
            <View accessible accessibilityLabel={view.summary} style={detailStyles.counterBlock}>
              <DetailCounter
                value={view.value}
                unit={view.unit}
                faded={view.isDone}
                celebrate={celebrate ? [swatch.strip, swatch.accent, accent.strong] : null}
              />
              <AppText variant="bodyStrong" tone="secondary" style={detailStyles.date}>
                {longDateLine(view)}
                {view.isDone ? ' · Done' : ''}
              </AppText>
            </View>
            {progress !== null ? (
              <View style={detailStyles.progress}>
                <ProgressBar value={progress} color={swatch.strip} trackColor={colors.surfaceMuted} height={8} />
                <AppText variant="caption" tone="secondary" style={detailStyles.progressText}>
                  {`${Math.round(progress * 100)}% of the wait is behind you`}
                </AppText>
              </View>
            ) : null}
          </DetailPage>

          <Breakdown view={view} today={today} />
          <Repeats view={view} today={today} />
          <ReminderSection
            source={eventSource(event)}
            archived={event.isArchived}
            onEdit={() => router.push({ pathname: '/event/[id]/edit', params: { id: event.id } })}
          />
        </View>
      </ScrollView>
      {sharing.sheet}
    </>
  );
}

function Breakdown({ view, today }: { view: EventView; today: CivilDate }) {
  const { state, event } = view;
  if (state.kind === 'upcoming' || state.kind === 'elapsed') {
    const span = state.kind === 'upcoming' ? spanBreakdown(today, state.target) : spanBreakdown(event.eventDate, today);
    if (span.totalDays === 0) return null;
    return (
      <DetailSection title="In other words">
        <DetailTiles tiles={spanTiles(span)} />
      </DetailSection>
    );
  }
  let rows: [string, string][] = [];
  if (state.kind === 'done') {
    rows = [
      ['Was on', formatFullDate(state.target)],
      ['Since then', formatDurationLong(calendarDifference(state.target, today))],
    ];
  } else if (state.kind === 'notYet') {
    rows = [['Starts', formatRelative(state.daysUntil)]];
  }
  if (rows.length === 0) return null;
  return (
    <DetailSection title={state.kind === 'done' ? 'Looking back' : 'In other words'}>
      <DetailRows rows={rows} />
    </DetailSection>
  );
}

/** Days always; weeks and months only when they say something the days don't. */
function spanTiles(span: SpanBreakdown): DetailTile[] {
  const tiles: DetailTile[] = [{ value: formatCount(span.totalDays), label: span.totalDays === 1 ? 'day' : 'days' }];
  if (span.weeks > 0) {
    tiles.push({
      value: span.weekDays ? `${formatCount(span.weeks)}w ${span.weekDays}d` : formatCount(span.weeks),
      label: span.weekDays ? 'weeks and days' : span.weeks === 1 ? 'week' : 'weeks',
      accessibilityLabel: formatWeeks(span.weeks, span.weekDays),
    });
  }
  const { years, months } = span.duration;
  if (years > 0 || months > 0) {
    tiles.push({
      value: formatDurationShort(span.duration),
      label: years > 0 ? 'years, months, days' : 'months and days',
      accessibilityLabel: formatDurationLong(span.duration),
    });
  }
  return tiles;
}

function Repeats({ view, today }: { view: EventView; today: CivilDate }) {
  const { event, state } = view;
  const rule = event.recurrence;
  if (!rule) return null;
  const next = state.kind === 'elapsed' ? state.nextRepeat : state.kind === 'done' ? null : view.focusDate;
  const rows: [string, string][] = [
    ['Repeats', describeRule({ ...rule, endDate: null })],
    ['Next', next ? `${formatFullDate(next)}, ${formatRelative(daysBetween(today, next))}` : 'No more dates'],
    ['First date', formatFullDate(event.eventDate)],
    ['Ends', rule.endDate ? formatFullDate(rule.endDate) : 'Never'],
  ];
  return (
    <DetailSection title="Repeats">
      <DetailRows rows={rows} />
    </DetailSection>
  );
}
