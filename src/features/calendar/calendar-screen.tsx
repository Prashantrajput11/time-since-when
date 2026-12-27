import { useRouter } from 'expo-router';
import { useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';

import { AppText, Em } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { Screen } from '@/components/screen';
import {
  addDays,
  daysInMonth,
  formatDate,
  monthGrid,
  parseDate,
  shiftMonth,
  yearMonthOf,
  type CivilDate,
  type Weekday,
  type YearMonth,
} from '@/domain/calculations';
import type { Category, PaletteKey } from '@/domain/models';
import { ItemRow, itemHref } from '@/features/common/item-row';
import { resolveLook } from '@/features/common/look';
import { useToday } from '@/hooks/use-today';
import { formatCount, formatLongDate, formatMonthParts, weekdayNames } from '@/lib/format-date';
import { useActivities, useCategories, useEvents, useOccurrencesBetween, usePreference } from '@/services/database';
import { fonts, radii, spacing, useTheme } from '@/theme';

import { calendarEntries, countMarkers, markersOf, MARKER_ORDER, type CalendarEntry, type MarkerKind } from './calendar-entries';

const MARKER_COLOUR: Record<MarkerKind, PaletteKey> = {
  countdown: 'coral',
  milestone: 'lavender',
  logged: 'sage',
  due: 'sage',
};

const MARKER_NAMES: Record<MarkerKind, [one: string, many: string]> = {
  countdown: ['countdown', 'countdowns'],
  milestone: ['milestone', 'milestones'],
  logged: ['activity logged', 'activities logged'],
  due: ['activity due', 'activities due'],
};

const LEGEND_LABELS: Record<MarkerKind, string> = {
  countdown: 'Countdowns',
  milestone: 'Milestones',
  logged: 'Logged',
  due: 'Due',
};

const SWIPE_DISTANCE = 50;

const firstOf = ({ year, month }: YearMonth) => formatDate({ year, month, day: 1 });
const lastOf = ({ year, month }: YearMonth) => formatDate({ year, month, day: daysInMonth(year, month) });
const sameMonth = (a: YearMonth, b: YearMonth) => a.year === b.year && a.month === b.month;

/** A week of the grid with the neighbouring months' days filled in, so it has no gaps. */
function fullWeek(week: readonly (CivilDate | null)[]): { date: CivilDate; outside: boolean }[] {
  const known = week.findIndex(Boolean);
  const anchor = week[known] as CivilDate;
  return week.map((date, i) => (date ? { date, outside: false } : { date: addDays(anchor, i - known), outside: true }));
}

const NEXT_MONTH = FadeInRight.duration(220);
const PREVIOUS_MONTH = FadeInLeft.duration(220);

export function CalendarScreen() {
  const router = useRouter();
  const { colors, accent } = useTheme();
  const today = useToday();
  const [weekStart] = usePreference('weekStart');
  const weekStartsOn: Weekday = weekStart === 'sunday' ? 0 : 1;
  const [shown, setShown] = useState(() => yearMonthOf(today));
  // Which side the next month slides in from.
  const [direction, setDirection] = useState<-1 | 1>(1);
  const [picked, setPicked] = useState<CivilDate>(today);
  const todayMonth = yearMonthOf(today);
  // A day picked in another month gives way to today, or the 1st, of the month shown.
  const selected = sameMonth(yearMonthOf(picked), shown) ? picked : sameMonth(shown, todayMonth) ? today : firstOf(shown);

  const from = firstOf(shown);
  const to = lastOf(shown);
  const events = useEvents();
  const activities = useActivities();
  const logs = useOccurrencesBetween(from, to);
  const categories = useCategories();
  const categoryOf = (id: string | null): Category | undefined =>
    categories.status === 'ready' ? categories.data.find((category) => category.id === id) : undefined;

  const entries = calendarEntries(
    events.status === 'ready' ? events.data : [],
    activities.status === 'ready' ? activities.data : [],
    logs.status === 'ready' ? logs.data : [],
    from,
    to,
    today,
  );
  const counts = countMarkers(entries);
  const weeks = monthGrid(shown, weekStartsOn);
  const names = weekdayNames(weekStartsOn);
  const label = formatMonthParts(shown);
  const selectedEntries = entries.get(selected) ?? [];

  const step = (delta: -1 | 1) => {
    setDirection(delta);
    setShown((current) => shiftMonth(current, delta));
  };
  const showMonthOf = (date: CivilDate) => {
    const month = yearMonthOf(date);
    setDirection(date < firstOf(shown) ? -1 : 1);
    setShown(month);
    setPicked(date);
  };

  // Swipe sideways over the grid to change month. Made once, so it only uses the state setters.
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderRelease: (_, { dx }) => {
        if (Math.abs(dx) < SWIPE_DISTANCE) return;
        const delta = dx < 0 ? 1 : -1;
        setDirection(delta);
        setShown((current) => shiftMonth(current, delta));
      },
    }),
  );

  const arrow = (direction: -1 | 1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direction < 0 ? 'Previous month' : 'Next month'}
      android_ripple={{ color: colors.ripple, borderless: true, radius: 22 }}
      onPress={() => step(direction)}
      style={[styles.arrow, { backgroundColor: colors.surfaceMuted }]}
    >
      <Icon name={direction < 0 ? 'chevron_left' : 'chevron_right'} color={colors.text} size={22} />
    </Pressable>
  );

  return (
    <Screen
      kicker="Calendar"
      title={
        <>
          {label.month} <Em>{label.year}</Em>
        </>
      }
      titleLabel={`${label.month} ${label.year}`}
      headerAccessory={
        <View style={styles.arrows}>
          {arrow(-1)}
          {arrow(1)}
        </View>
      }
    >
      <Card style={styles.grid} {...pan.panHandlers}>
        <View style={styles.week} importantForAccessibility="no-hide-descendants">
          {names.map((name) => (
            <AppText key={name.long} variant="kicker" tone="secondary" style={styles.weekdayLabel}>
              {name.short}
            </AppText>
          ))}
        </View>
        <Animated.View key={from} entering={direction > 0 ? NEXT_MONTH : PREVIOUS_MONTH} style={styles.weeks}>
          {weeks.map((week) => (
            <View key={week.find(Boolean)} style={styles.week}>
              {fullWeek(week).map(({ date, outside }) => {
                const isToday = date === today;
                if (outside) {
                  return (
                    <Pressable
                      key={date}
                      accessibilityRole="button"
                      accessibilityLabel={`${dayLabel(date, isToday, undefined)}, ${date < from ? 'previous' : 'next'} month`}
                      onPress={() => showMonthOf(date)}
                      style={styles.cell}
                    >
                      <View style={[styles.day, isToday && { borderColor: accent.strong, borderWidth: 2 }]}>
                        <AppText variant="body" style={{ color: colors.textTertiary }}>
                          {parseDate(date).day}
                        </AppText>
                      </View>
                    </Pressable>
                  );
                }
                const isSelected = date === selected;
                const dayEntries = entries.get(date);
                const markers = markersOf(dayEntries);
                return (
                  <Pressable
                    key={date}
                    accessibilityRole="button"
                    accessibilityLabel={dayLabel(date, isToday, dayEntries)}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => setPicked(date)}
                    style={styles.cell}
                  >
                    <View
                      style={[
                        styles.day,
                        // Today is filled; another chosen day gets a ring.
                        isSelected && !isToday && { borderColor: accent.strong, borderWidth: 2 },
                        isToday && { backgroundColor: accent.strong },
                      ]}
                    >
                      <AppText
                        variant="body"
                        tone={isToday ? 'onAccent' : isSelected ? 'accent' : 'default'}
                        style={isToday || isSelected ? styles.dayEmphasis : undefined}
                      >
                        {parseDate(date).day}
                      </AppText>
                    </View>
                    <View style={styles.markers}>
                      {markers.map((marker) => (
                        <Marker key={marker} kind={marker} />
                      ))}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Animated.View>
      </Card>

      <Legend counts={counts} />

      {sameMonth(shown, todayMonth) && selected === today ? null : (
        <PillButton
          icon="today"
          label="Back to today"
          onPress={() => {
            setShown(todayMonth);
            setPicked(today);
          }}
        />
      )}

      <View style={styles.section}>
        <View style={styles.dayHeading}>
          <AppText variant="title" accessibilityRole="header" style={styles.dayTitle}>
            {selected === today ? `Today, ${formatLongDate(selected)}` : formatLongDate(selected)}
          </AppText>
          {selectedEntries.length > 0 ? (
            <AppText variant="label" tone="secondary">
              {formatCount(selectedEntries.length)}
            </AppText>
          ) : null}
        </View>
        {selectedEntries.length === 0 ? (
          <AppText tone="secondary" style={styles.quiet}>
            {selected === today ? 'Nothing on today.' : 'Nothing on this day.'}
          </AppText>
        ) : (
          selectedEntries.map((entry) => (
            <EntryRow
              key={entry.key}
              entry={entry}
              category={categoryOf(entry.categoryId)}
              onPress={() => router.push(itemHref({ kind: entry.source, id: entry.id }))}
            />
          ))
        )}
      </View>
    </Screen>
  );
}

/** 'Friday, 25 December, today: 1 countdown, 2 activities logged'. */
function dayLabel(date: CivilDate, isToday: boolean, entries: readonly CalendarEntry[] | undefined): string {
  const base = `${formatLongDate(date)}${isToday ? ', today' : ''}`;
  if (!entries?.length) return base;
  const parts = MARKER_ORDER.map((marker) => {
    const n = entries.filter((entry) => entry.marker === marker).length;
    if (!n) return null;
    const [one, many] = MARKER_NAMES[marker];
    return `${formatCount(n)} ${n === 1 ? one : many}`;
  }).filter(Boolean);
  return `${base}: ${parts.join(', ')}`;
}

/** Dot, ring, square or open square, in the kind's colour. */
function Marker({ kind, size = 8 }: { kind: MarkerKind; size?: number }) {
  const { palette } = useTheme();
  const ink = palette[MARKER_COLOUR[kind]].ink;
  const shape = {
    width: size,
    height: size,
    borderRadius: kind === 'countdown' || kind === 'milestone' ? size / 2 : size / 5,
  };
  const filled = kind === 'countdown' || kind === 'logged';
  return (
    <View
      style={[
        shape,
        filled ? { backgroundColor: ink } : { borderWidth: Math.max(1.5, size / 4), borderColor: ink },
      ]}
    />
  );
}

/** What the markers mean, as chips with this month's counts. */
function Legend({ counts }: { counts: Record<MarkerKind, number> }) {
  const { colors } = useTheme();
  return (
    <View style={styles.legend} accessibilityRole="summary">
      {MARKER_ORDER.map((marker) => (
        <View
          key={marker}
          accessible
          accessibilityLabel={`${LEGEND_LABELS[marker]}: ${formatCount(counts[marker])}`}
          style={[styles.legendChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Marker kind={marker} size={10} />
          <AppText variant="label">{LEGEND_LABELS[marker]}</AppText>
          <AppText variant="label" tone="secondary">
            {formatCount(counts[marker])}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function EntryRow({ entry, category, onPress }: { entry: CalendarEntry; category?: Category; onPress: () => void }) {
  const look = resolveLook(entry, entry.itemKind, category);
  return (
    <ItemRow
      look={look}
      title={entry.title}
      caption={entry.detail}
      onPress={onPress}
      accessibilityLabel={`${entry.title}, ${entry.detail}`}
      trailing={<Marker kind={entry.marker} size={10} />}
    />
  );
}

const styles = StyleSheet.create({
  arrows: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.lg,
    gap: spacing.xs,
    overflow: 'hidden',
  },
  weeks: {
    gap: spacing.xs,
  },
  week: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  cell: {
    flex: 1,
    height: 54,
    alignItems: 'center',
    paddingTop: 2,
  },
  day: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayEmphasis: {
    fontFamily: fonts.numbers,
    fontSize: 20,
    lineHeight: 24,
  },
  markers: {
    flexDirection: 'row',
    gap: 3,
    height: 8,
    marginTop: 4,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: -spacing.sm,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.chip,
    borderWidth: StyleSheet.hairlineWidth,
  },
  section: {
    gap: spacing.md,
  },
  dayHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  dayTitle: {
    flex: 1,
  },
  quiet: {
    paddingHorizontal: spacing.xs,
  },
});
