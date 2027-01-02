import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import type { CivilDate } from '@/domain/calculations';
import type { ReminderSettings } from '@/domain/models';
import { useToday } from '@/hooks/use-today';
import { formatShortDateFrom, formatTime } from '@/lib/format-date';
import { haptics } from '@/lib/haptics';
import { screenPadding, spacing, useTheme } from '@/theme';

import { offsetLabel, REMINDER_OFFSETS, reminderDays, timeNow, type ReminderDay, type ReminderSource } from './reminder-plan';

interface ReminderDaysSheetProps {
  visible: boolean;
  source: ReminderSource;
  value: ReminderSettings;
  onClose: () => void;
  /** The days picked, fewest days before first. Empty means reminders off. */
  onDone: (offsetsDays: number[]) => void;
}

/**
 * Every choice of days, each with the date it comes, to tick as many as you like.
 * A day that has already gone can't be ticked, only unticked.
 */
export function ReminderDaysSheet({ visible, source, value, onClose, onDone }: ReminderDaysSheetProps) {
  // Each opening starts again from `value`.
  const [opening, setOpening] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpening(opening + 1);
  }
  return (
    <BottomSheet visible={visible} onClose={onClose} contentStyle={styles.sheet}>
      <SheetBody key={opening} source={source} value={value} onClose={onClose} onDone={onDone} />
    </BottomSheet>
  );
}

function SheetBody({ source, value, onClose, onDone }: Omit<ReminderDaysSheetProps, 'visible'>) {
  const today = useToday();
  const [picked, setPicked] = useState<readonly number[]>(value.offsetsDays);
  // Any day saved that the form doesn't offer stays, so it can be unticked.
  const choices = [...new Set([...REMINDER_OFFSETS, ...value.offsetsDays])].sort((a, b) => a - b);
  const days = new Map(reminderDays(source, choices, value.time, { today, now: timeNow() }).map((day) => [day.offset, day]));
  const waiting = source.kind === 'activity' && !source.lastDone;

  const toggle = (offset: number) => {
    haptics.tap();
    setPicked((current) => (current.includes(offset) ? current.filter((n) => n !== offset) : [...current, offset]));
  };

  return (
    <>
      <View style={styles.head}>
        <AppText variant="heading" accessibilityRole="header">
          When should we remind you?
        </AppText>
        <AppText tone="secondary">
          {waiting
            ? 'Pick as many as you like. They start once you’ve logged it.'
            : `Pick as many as you like. Each comes at ${formatTime(value.time)}.`}
        </AppText>
      </View>
      <View>
        {choices.map((offset, i) => (
          <DayRow
            key={offset}
            day={days.get(offset) ?? { offset, date: null, state: 'passed' }}
            today={today}
            checked={picked.includes(offset)}
            last={i === choices.length - 1}
            onPress={() => toggle(offset)}
          />
        ))}
      </View>
      <Button
        label={picked.length > 0 ? 'Done' : 'Turn reminders off'}
        variant={picked.length > 0 ? 'primary' : 'secondary'}
        onPress={() => {
          onDone([...picked].sort((a, b) => a - b));
          onClose();
        }}
      />
    </>
  );
}

function DayRow({
  day,
  today,
  checked,
  last,
  onPress,
}: {
  day: ReminderDay;
  today: CivilDate;
  checked: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const { colors, accent } = useTheme();
  const label = offsetLabel(day.offset);
  const passed = day.state === 'passed';
  // A day that has gone can still be unticked.
  const disabled = passed && !checked;
  const when = day.date ? formatShortDateFrom(day.date, today) : passed ? 'Already passed' : null;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={when ? `${label}, ${when}` : label}
      accessibilityState={{ checked, disabled }}
      android_ripple={{ color: colors.ripple }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
    >
      <View style={[styles.content, disabled && styles.gone]}>
        <View
          style={[
            styles.box,
            checked ? { backgroundColor: accent.strong, borderColor: accent.strong } : { borderColor: colors.textSecondary },
          ]}
        >
          {checked ? <Icon name="check" color={accent.onStrong} size={18} /> : null}
        </View>
        <AppText variant="title" style={styles.label}>
          {label}
        </AppText>
        {when ? (
          <AppText variant="caption" tone="secondary">
            {when}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: screenPadding,
    gap: spacing.lg,
  },
  head: {
    gap: spacing.xs,
  },
  row: {
    minHeight: 56,
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  gone: {
    opacity: 0.45,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    flex: 1,
  },
});
