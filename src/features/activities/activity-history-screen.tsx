import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { PillButton } from '@/components/pill-button';
import { TopBar } from '@/components/top-bar';
import { historyWithGaps, summarizeLogs } from '@/domain/calculations';
import { DetailMissing, detailStyles } from '@/features/common/detail-parts';
import { resolveLook } from '@/features/common/look';
import { useToday } from '@/hooks/use-today';
import { dayUnit, formatCount } from '@/lib/format-date';
import { useActivityDetail, useCategories } from '@/services/database';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { describeActivity } from './activity-view';
import { LogRow } from './log-row';
import { useLogSheet } from './log-sheet';

/** Every log of one activity, newest first. Tap a log to edit or delete it. */
export function ActivityHistoryScreen({ id }: { id: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const result = useActivityDetail(id);
  const categories = useCategories();
  const today = useToday();
  const { colors, palette } = useTheme();
  const logSheet = useLogSheet();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (result.status === 'loading') return <View style={[detailStyles.screen, { backgroundColor: colors.background }]} />;
  if (result.status === 'error' || result.data === null) {
    return (
      <DetailMissing error={result.status === 'error' ? result.error : undefined} onBack={back} onHome={() => router.replace('/')} />
    );
  }

  const { activity, occurrences } = result.data;
  const category = categories.status === 'ready' ? categories.data.find((c) => c.id === activity.categoryId) : undefined;
  const ink = palette[resolveLook(activity, 'activity', category).colour].ink;
  const history = historyWithGaps(occurrences);
  const { stats } = describeActivity(activity, summarizeLogs(occurrences.map((o) => o.occurrenceDate)), today);
  const summary = [
    `${formatCount(stats.count)} ${stats.count === 1 ? 'log' : 'logs'}`,
    stats.averageIntervalDays !== null
      ? `every ${formatCount(stats.averageIntervalDays)} ${dayUnit(stats.averageIntervalDays)} on average`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[detailStyles.screen, { backgroundColor: colors.background }]}>
      <TopBar leading={{ icon: 'arrow_back', label: 'Back', onPress: back }} title="History" />
      <FlatList
        data={history}
        keyExtractor={(entry) => entry.item.id}
        renderItem={({ item: entry, index }) => (
          <View
            style={[
              styles.rowWrap,
              { backgroundColor: colors.surface, borderColor: colors.border },
              index === 0 && styles.first,
              index === history.length - 1 && styles.last,
            ]}
          >
            <LogRow
              entry={entry}
              today={today}
              isLatest={index === 0}
              hasNext={index < history.length - 1}
              ink={ink}
              onPress={() => logSheet.edit(activity, entry.item)}
            />
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="heading" accessibilityRole="header">
              {activity.title}
            </AppText>
            <AppText tone="secondary">{summary}</AppText>
            <PillButton icon="add" label="Add an earlier log" onPress={() => logSheet.addPast(activity)} />
          </View>
        }
        ListEmptyComponent={
          <Card style={styles.empty}>
            <AppText variant="title">Nothing logged yet</AppText>
            <AppText tone="secondary">Log it each time you do it, and the history builds up here.</AppText>
            <Button label="Log it" icon="add" accessibilityLabel={`Log ${activity.title}`} onPress={() => logSheet.log(activity)} />
          </Card>
        }
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
      />
      {logSheet.sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenPadding,
  },
  header: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  rowWrap: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  first: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    paddingTop: spacing.sm,
  },
  last: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: radii.card,
    borderBottomRightRadius: radii.card,
    paddingBottom: spacing.sm,
  },
  empty: {
    gap: spacing.md,
  },
});
