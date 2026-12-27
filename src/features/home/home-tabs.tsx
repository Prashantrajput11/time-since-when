import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { formatCount } from '@/lib/format-date';
import { screenPadding, spacing, useTheme } from '@/theme';

import type { HomeFilter, HomeStats } from './home-list';

const TABS = [
  { value: 'all', label: 'All', count: (stats: HomeStats) => stats.total },
  { value: 'upcoming', label: 'Upcoming', count: (stats: HomeStats) => stats.upcoming },
  { value: 'since', label: 'Since', count: (stats: HomeStats) => stats.since },
  { value: 'activities', label: 'Activities', count: (stats: HomeStats) => stats.activities },
] as const satisfies readonly { value: HomeFilter; label: string; count: (stats: HomeStats) => number }[];

/** Home's tabs, each with how many it holds, the chosen one underlined in the accent. */
export function HomeTabs({ value, stats, onChange }: { value: HomeFilter; stats: HomeStats; onChange: (filter: HomeFilter) => void }) {
  const { colors, accent } = useTheme();
  return (
    <View style={[styles.bleed, { borderBottomColor: colors.border }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        contentContainerStyle={styles.row}
      >
        {TABS.map((tab) => {
          const selected = tab.value === value;
          const count = tab.count(stats);
          return (
            <Pressable
              key={tab.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${tab.label}, ${formatCount(count)}`}
              android_ripple={{ color: colors.ripple }}
              onPress={() => onChange(tab.value)}
              style={styles.tab}
            >
              <View style={styles.label}>
                <AppText variant="bodyStrong" tone={selected ? 'default' : 'secondary'}>
                  {tab.label}
                </AppText>
                <AppText variant="label" tone="secondary">
                  {formatCount(count)}
                </AppText>
              </View>
              <View style={[styles.underline, { backgroundColor: selected ? accent.strong : 'transparent' }]} />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: {
    marginHorizontal: -screenPadding,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    paddingHorizontal: screenPadding - spacing.sm,
  },
  tab: {
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    justifyContent: 'flex-end',
  },
  label: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingBottom: spacing.sm + 2,
    marginHorizontal: spacing.xs,
  },
  underline: {
    height: 3,
    borderRadius: 1.5,
    marginHorizontal: spacing.xs,
  },
});
