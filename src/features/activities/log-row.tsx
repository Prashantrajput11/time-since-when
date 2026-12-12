import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { daysBetween, type CivilDate, type HistoryEntry } from '@/domain/calculations';
import type { ActivityOccurrence } from '@/domain/models';
import { dayUnit, formatCount, formatLongDateWithYear, formatRelative } from '@/lib/format-date';
import { capitalise } from '@/lib/text';
import { spacing, useTheme } from '@/theme';

/** 'First log', 'Same day as the one before', '9 days after the one before'. */
export function gapText(daysSincePrevious: number | null): string {
  if (daysSincePrevious === null) return 'First log';
  if (daysSincePrevious === 0) return 'Same day as the one before';
  return `${formatCount(daysSincePrevious)} ${dayUnit(daysSincePrevious)} after the one before`;
}

interface LogRowProps {
  entry: HistoryEntry<ActivityOccurrence>;
  today: CivilDate;
  /** The newest log: a filled dot and no line above it. */
  isLatest: boolean;
  /** Draws the line down to the next row. */
  hasNext: boolean;
  /** The item colour for the dot. */
  ink: string;
  onPress: () => void;
}

/** One log on a timeline: date, how long ago, its note and the gap since the one before. */
export function LogRow({ entry, today, isLatest, hasNext, ink, onPress }: LogRowProps) {
  const { colors } = useTheme();
  const { item, daysSincePrevious } = entry;
  const ago = capitalise(formatRelative(-daysBetween(item.occurrenceDate, today)));
  const date = formatLongDateWithYear(item.occurrenceDate);
  const gap = gapText(daysSincePrevious);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[date, ago, item.note ? `Note: ${item.note}` : null, gap].filter(Boolean).join(', ')}
      accessibilityHint="Edit or delete this log"
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.rail}>
        <View style={[styles.lineAbove, { backgroundColor: isLatest ? 'transparent' : colors.border }]} />
        <View
          style={[
            styles.dot,
            isLatest ? { backgroundColor: ink, borderColor: ink } : { backgroundColor: colors.surface, borderColor: colors.textTertiary },
          ]}
        />
        {hasNext ? <View style={[styles.line, { backgroundColor: colors.border }]} /> : null}
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <AppText variant="bodyStrong" style={styles.date}>
            {date}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {ago}
          </AppText>
        </View>
        {item.note ? <AppText tone="secondary">{item.note}</AppText> : null}
        <AppText variant="caption" tone="secondary">
          {gap}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rail: {
    width: 14,
    alignItems: 'center',
  },
  lineAbove: {
    width: 2,
    height: spacing.lg,
    marginBottom: 4,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },
  line: {
    flex: 1,
    width: 2,
    marginTop: 4,
  },
  body: {
    flex: 1,
    gap: 2,
    paddingVertical: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  date: {
    flex: 1,
  },
});
