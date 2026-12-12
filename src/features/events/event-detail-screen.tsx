import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { IconButton } from '@/components/icon-button';
import { ProgressBar } from '@/components/progress-bar';
import { TopBar } from '@/components/top-bar';
import { calendarDifference, daysBetween, spanBreakdown, type CivilDate, type SpanBreakdown } from '@/domain/calculations';
import type { Category } from '@/domain/models';
import { ArchivedBanner, DetailHero, DetailMissing, DetailRows, DetailSection, detailStyles, heroCounter } from '@/features/common/detail-parts';
import { resolveLook } from '@/features/common/look';
import { eventSource } from '@/features/reminders/reminder-plan';
import { ReminderSection } from '@/features/reminders/reminder-section';
import { useToday } from '@/hooks/use-today';
import {
  formatCount,
  formatDurationLong,
  formatFullDate,
  formatLongDateWithYear,
  formatRelative,
  formatWeeks,
} from '@/lib/format-date';
import { useCategories, useEvent } from '@/services/database';
import { spacing, useTheme } from '@/theme';

import { useEventActions } from './event-actions';
import { useEventMenu } from './event-menu';
import { describeEvent, describeRule, waitProgress, type EventView } from './event-view';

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
  const { event } = view;
  const look = resolveLook(event, event.type, category);
  const swatch = palette[look.colour];
  const progress = waitProgress(view, today);
  const kicker = category ? `${view.typeLabel} · ${category.name}` : view.typeLabel;
  const counter = heroCounter(view.value);

  return (
    <>
      <TopBar
        overlay
        leading={{ icon: 'arrow_back', label: 'Back', onPress: onBack }}
        actions={
          <>
            <IconButton
              icon="favorite"
              label={event.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              selected={event.isFavourite}
              color={event.isFavourite ? accent.strong : colors.text}
              background={colors.surface}
              onPress={() => actions.toggleFavourite(event)}
            />
            <IconButton icon="share" label="Share" background={colors.surface} onPress={() => actions.share(view)} />
            <IconButton
              icon="edit"
              label="Edit"
              background={colors.surface}
              onPress={() => router.push({ pathname: '/event/[id]/edit', params: { id: event.id } })}
            />
            <IconButton icon="more_vert" label="More options" background={colors.surface} onPress={onMore} />
          </>
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}>
        <DetailHero icon={look.icon} colour={look.colour} coverUri={event.coverImageUri} />

        <View style={detailStyles.body}>
          {event.isArchived ? <ArchivedBanner onRestore={() => void actions.setArchived(event, false)} /> : null}
          <View style={detailStyles.titleBlock}>
            <AppText variant="kicker" tone="secondary">
              {kicker}
            </AppText>
            <AppText variant="display" accessibilityRole="header">
              {event.title}
            </AppText>
          </View>

          <View accessible accessibilityLabel={view.summary} style={detailStyles.counterBlock}>
            <View style={detailStyles.count}>
              <AppText
                variant={counter.variant}
                style={[counter.style, { color: view.isDone ? colors.textSecondary : swatch.ink }]}
              >
                {view.value}
              </AppText>
              {view.unit ? (
                <AppText variant="heading" tone="secondary" style={detailStyles.unit}>
                  {view.unit}
                </AppText>
              ) : null}
            </View>
            <AppText variant="bodyStrong" tone="secondary">
              {event.type === 'since' ? `Since ${formatLongDateWithYear(event.eventDate)}` : formatLongDateWithYear(view.focusDate)}
              {view.isDone ? ' · Done' : ''}
            </AppText>
          </View>

          {progress !== null ? (
            <View style={detailStyles.progress}>
              <ProgressBar value={progress} color={swatch.ink} trackColor={swatch.accent} height={8} />
              <AppText variant="caption" tone="secondary">
                {`${Math.round(progress * 100)}% of the wait is behind you`}
              </AppText>
            </View>
          ) : null}

          <Breakdown view={view} today={today} />
          <Repeats view={view} today={today} />
          <ReminderSection
            source={eventSource(event)}
            archived={event.isArchived}
            onEdit={() => router.push({ pathname: '/event/[id]/edit', params: { id: event.id } })}
          />
        </View>
      </ScrollView>
    </>
  );
}

function Breakdown({ view, today }: { view: EventView; today: CivilDate }) {
  const { state, event } = view;
  let rows: [string, string][] = [];
  if (state.kind === 'upcoming') {
    rows = spanRows(spanBreakdown(today, state.target), 'Months and days');
  } else if (state.kind === 'elapsed') {
    rows = spanRows(spanBreakdown(event.eventDate, today), 'Years, months, days');
  } else if (state.kind === 'done') {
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
function spanRows(span: SpanBreakdown, monthsLabel: string): [string, string][] {
  const rows: [string, string][] = [['Days', formatCount(span.totalDays)]];
  if (span.weeks > 0) rows.push(['Weeks', formatWeeks(span.weeks, span.weekDays)]);
  if (span.duration.years > 0 || span.duration.months > 0) rows.push([monthsLabel, formatDurationLong(span.duration)]);
  return rows;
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
