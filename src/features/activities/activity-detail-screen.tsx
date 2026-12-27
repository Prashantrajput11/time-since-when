import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { PillButton } from '@/components/pill-button';
import { ProgressBar } from '@/components/progress-bar';
import { TopBar } from '@/components/top-bar';
import { daysBetween, historyWithGaps, summarizeLogs, type CivilDate } from '@/domain/calculations';
import type { Category } from '@/domain/models';
import {
  ArchivedBanner,
  DetailCounter,
  DetailMissing,
  DetailPage,
  DetailSection,
  detailStyles,
  DetailTiles,
  useScrolledPastPage,
  type DetailTile,
} from '@/features/common/detail-parts';
import { resolveLook } from '@/features/common/look';
import { ReminderSection } from '@/features/reminders/reminder-section';
import { useToday } from '@/hooks/use-today';
import { dayUnit, formatCount, formatFullDate, formatLongDateWithYear, formatRelative, formatShortDate } from '@/lib/format-date';
import { capitalise } from '@/lib/text';
import { useActivityDetail, useCategories, type ActivityDetail } from '@/services/database';
import { spacing, useTheme } from '@/theme';

import { useActivityActions } from './activity-actions';
import { useActivityMenu } from './activity-menu';
import { describeActivity, type ActivityView } from './activity-view';
import { LogRow } from './log-row';
import { useLogSheet } from './log-sheet';

/** How many logs the detail screen previews before "See all". */
const PREVIEW_COUNT = 3;

export function ActivityDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  const result = useActivityDetail(id);
  const categories = useCategories();
  const today = useToday();
  const { colors } = useTheme();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const menu = useActivityMenu({ onDeleted: back });
  const logSheet = useLogSheet();

  if (result.status === 'loading') return <View style={[detailStyles.screen, { backgroundColor: colors.background }]} />;
  if (result.status === 'error' || result.data === null) {
    return (
      <DetailMissing error={result.status === 'error' ? result.error : undefined} onBack={back} onHome={() => router.replace('/')} />
    );
  }

  const detail = result.data;
  const category = categories.status === 'ready' ? categories.data.find((c) => c.id === detail.activity.categoryId) : undefined;
  return (
    <View style={[detailStyles.screen, { backgroundColor: colors.background }]}>
      <Detail
        detail={detail}
        category={category}
        today={today}
        onBack={back}
        onMore={() => menu.open(detail.activity, detail.occurrences.length)}
        logSheet={logSheet}
      />
      {menu.sheet}
      {logSheet.sheet}
    </View>
  );
}

interface DetailProps {
  detail: ActivityDetail;
  category?: Category;
  today: CivilDate;
  onBack: () => void;
  onMore: () => void;
  logSheet: ReturnType<typeof useLogSheet>;
}

function Detail({ detail, category, today, onBack, onMore, logSheet }: DetailProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, palette, accent } = useTheme();
  const actions = useActivityActions();
  const { activity, occurrences } = detail;
  const view = describeActivity(activity, summarizeLogs(occurrences.map((o) => o.occurrenceDate)), today);
  const look = resolveLook(activity, 'activity', category);
  const swatch = palette[look.colour];
  const neverDone = view.stats.daysSince === null;
  const history = historyWithGaps(occurrences);
  const overdue = view.due?.kind === 'overdue';
  const openHistory = () => router.push({ pathname: '/activity/[id]/history', params: { id: activity.id } });
  const scroll = useScrolledPastPage();

  return (
    <>
      <TopBar
        leading={{ icon: 'arrow_back', label: 'Back', onPress: onBack }}
        title={activity.title}
        scrolled={scroll.past}
        actions={
          <>
            <IconButton
              icon="favorite"
              label={activity.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              selected={activity.isFavourite}
              color={activity.isFavourite ? accent.strong : colors.text}
              background={activity.isFavourite ? accent.tint : undefined}
              onPress={() => actions.toggleFavourite(activity)}
            />
            <IconButton
              icon="edit"
              label="Edit"
              onPress={() => router.push({ pathname: '/activity/[id]/edit', params: { id: activity.id } })}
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
          {activity.isArchived ? <ArchivedBanner onRestore={() => void actions.setArchived(activity, false)} /> : null}
          <DetailPage
            colours={overdue ? { strip: colors.danger, onStrip: colors.onDanger } : swatch}
            icon={look.icon}
            kicker={category ? `${view.typeLabel} · ${category.name}` : view.typeLabel}
            title={activity.title}
            onLayout={scroll.onPageLayout}
          >
            <View accessible accessibilityLabel={view.summary} style={detailStyles.counterBlock}>
              <DetailCounter value={view.value} unit={view.unit} faded={neverDone} />
              <AppText variant="bodyStrong" tone="secondary" style={detailStyles.date}>
                {view.stats.lastDate ? `Last done ${formatLongDateWithYear(view.stats.lastDate)}` : 'Log it the next time you do it.'}
              </AppText>
            </View>
          </DetailPage>

          <Button label="Log it" icon="add" accessibilityLabel={`Log ${activity.title}`} onPress={() => logSheet.log(activity)} />

          <TargetProgress view={view} ink={overdue ? colors.danger : swatch.strip} track={colors.surfaceMuted} />

          <DetailSection title="Stats">
            <DetailTiles tiles={statTiles(view, today)} />
          </DetailSection>

          <ReminderSection
            source={{
              kind: 'activity',
              id: activity.id,
              title: activity.title,
              targetInterval: activity.targetInterval,
              lastDone: view.stats.lastDate,
              reminders: activity.reminders,
            }}
            archived={activity.isArchived}
            onEdit={() => router.push({ pathname: '/activity/[id]/edit', params: { id: activity.id } })}
          />

          <DetailSection title="History" count={occurrences.length}>
            <Card flush style={styles.history}>
              {history.length === 0 ? (
                <AppText tone="secondary" style={styles.emptyHistory}>
                  Nothing logged yet. Each time you log it, it shows up here.
                </AppText>
              ) : (
                history.slice(0, PREVIEW_COUNT).map((entry, i, shown) => (
                  <LogRow
                    key={entry.item.id}
                    entry={entry}
                    today={today}
                    isLatest={i === 0}
                    hasNext={i < shown.length - 1}
                    ink={swatch.ink}
                    onPress={() => logSheet.edit(activity, entry.item)}
                  />
                ))
              )}
            </Card>
            <View style={styles.historyActions}>
              {history.length > PREVIEW_COUNT ? (
                <PillButton icon="history" label={`See all ${formatCount(history.length)} logs`} onPress={openHistory} />
              ) : history.length > 0 ? (
                <PillButton icon="history" label="Open history" onPress={openHistory} />
              ) : null}
              <PillButton icon="add" label="Add an earlier log" onPress={() => logSheet.addPast(activity)} />
            </View>
          </DetailSection>
        </View>
      </ScrollView>
    </>
  );
}

/** "7 of 14 days" toward the target, with when it's due. */
function TargetProgress({ view, ink, track }: { view: ActivityView; ink: string; track: string }) {
  const { stats, due, targetProgress } = view;
  if (targetProgress === null || !due || stats.daysSince === null || !stats.lastDate || !stats.nextDue) return null;
  const gap = daysBetween(stats.lastDate, stats.nextDue);
  return (
    <View style={detailStyles.progress}>
      {targetProgress > 0 ? <ProgressBar value={targetProgress} color={ink} trackColor={track} height={8} /> : null}
      <View style={styles.progressText}>
        <AppText variant="caption" tone="secondary">
          {targetProgress > 0 && targetProgress < 1
            ? `${formatCount(stats.daysSince)} of ${formatCount(gap)} ${dayUnit(gap)}`
            : `Target: ${view.targetText?.toLowerCase()}`}
        </AppText>
        <AppText variant="label" tone={due.kind === 'overdue' ? 'danger' : due.kind === 'today' ? 'accent' : 'secondary'}>
          {due.text}
        </AppText>
      </View>
    </View>
  );
}

/** Four tiles: how often, the usual gap, the target and when it's next due. */
function statTiles(view: ActivityView, today: CivilDate): DetailTile[] {
  const { stats } = view;
  const average = stats.averageIntervalDays;
  const dueIn = stats.nextDue ? daysBetween(today, stats.nextDue) : null;
  return [
    { value: formatCount(stats.count), label: stats.count === 1 ? 'time logged' : 'times logged' },
    average !== null
      ? { value: formatCount(average), label: `${dayUnit(average)} apart, on average` }
      : { value: '—', label: 'apart, on average', accessibilityLabel: 'Average gap: not enough logs yet' },
    { value: view.targetText ?? 'No target', label: 'target', words: true },
    stats.nextDue && dueIn !== null
      ? {
          value: formatShortDate(stats.nextDue),
          label: dueIn < 0 ? 'was due' : 'next due',
          detail: capitalise(formatRelative(dueIn)),
          words: true,
          accessibilityLabel: `${dueIn < 0 ? 'Was due' : 'Next due'} ${formatFullDate(stats.nextDue)}, ${formatRelative(dueIn)}`,
        }
      : { value: '—', label: 'next due', words: true, accessibilityLabel: 'Next due: no target set' },
  ];
}

const styles = StyleSheet.create({
  progressText: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  history: {
    paddingVertical: spacing.sm,
    overflow: 'hidden',
  },
  emptyHistory: {
    padding: spacing.lg,
  },
  historyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
