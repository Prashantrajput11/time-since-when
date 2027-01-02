import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { TimeSheet } from '@/components/time-sheet';
import { ToggleRow } from '@/components/toggle-row';
import type { CivilDate } from '@/domain/calculations';
import type { IconName, PaletteKey, ReminderSettings } from '@/domain/models';
import { FieldError, FormDivider } from '@/features/common/form-parts';
import { useToday } from '@/hooks/use-today';
import { formatShortDateFrom, formatTime } from '@/lib/format-date';
import { usePreference } from '@/services/database';
import { openNotificationSettings } from '@/services/notifications';
import { radii, spacing, useTheme } from '@/theme';

import { ReminderDaysSheet } from './reminder-days-sheet';
import { offsetLabel, reminderBlocker, reminderDays, timeNow, type ReminderDay, type ReminderSource } from './reminder-plan';
import { useNotificationPermission } from './use-reminders';

/** The rows' icons are 22 wide, then a gap: the plan, dividers and buttons line up with the text past them. */
const ICON = 22;
const TEXT_INSET = ICON + spacing.md;
const PLAN_ROW = 44;

function description(source: ReminderSource): string {
  switch (source.kind) {
    case 'countdown':
      return source.recurrence ? 'A nudge on each day, or before it' : 'A nudge on the day, or before it';
    case 'since':
      return 'Before each anniversary';
    case 'activity':
      return 'When it’s due, or before';
  }
}

interface ReminderFieldProps {
  value: ReminderSettings | null;
  onChange: (value: ReminderSettings | null) => void;
  /** The item as the form has it now: says whether it can have reminders and when they come. */
  source: ReminderSource;
  /** The item's icon and colour, for its own day in the plan. */
  look: { icon: IconName; colour: PaletteKey };
  error?: string;
}

/**
 * "Remind me", then the plan: each reminder with the date it comes. Change days
 * opens every choice in a sheet; the time opens the clock. Asks for permission when first turned on.
 */
export function ReminderField({ value, onChange, source, look, error }: ReminderFieldProps) {
  const { colors } = useTheme();
  const today = useToday();
  const [defaultTime] = usePreference('reminderTime');
  const [enabled] = usePreference('reminders');
  const permission = useNotificationPermission();
  const [daysOpen, setDaysOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const blocker = reminderBlocker(source);

  if (blocker) {
    return (
      <View style={styles.blocked}>
        <Icon name="notifications_off" color={colors.textSecondary} size={ICON} />
        <AppText tone="secondary" style={styles.flex}>
          {blocker}
        </AppText>
      </View>
    );
  }

  const turnOn = (on: boolean) => {
    if (!on) return onChange(null);
    onChange({ offsetsDays: [0], time: defaultTime });
    if (permission.state === 'undetermined') void permission.request();
  };

  return (
    <>
      <ToggleRow icon="notifications" label="Remind me" description={description(source)} value={value !== null} onChange={turnOn} />
      {value ? (
        <>
          <FormDivider inset={TEXT_INSET} />
          <ReminderPlan days={reminderDays(source, value.offsetsDays, value.time, { today, now: timeNow() })} today={today} look={look} />
          <FieldError message={error} />
          <FormDivider inset={TEXT_INSET} />
          <View style={styles.actions}>
            <PillButton icon="calendar_month" label="Change days" onPress={() => setDaysOpen(true)} />
            <PillButton
              icon="schedule"
              label={formatTime(value.time)}
              accessibilityLabel={`Time: ${formatTime(value.time)}. Change time`}
              onPress={() => setTimeOpen(true)}
            />
          </View>
          <PermissionNote state={permission.state} paused={enabled === 'off'} onAllow={() => void permission.request()} />
          <ReminderDaysSheet
            visible={daysOpen}
            source={source}
            value={value}
            onClose={() => setDaysOpen(false)}
            onDone={(offsetsDays) => onChange(offsetsDays.length > 0 ? { ...value, offsetsDays } : null)}
          />
          <TimeSheet
            visible={timeOpen}
            title="Remind me at"
            value={value.time}
            onClose={() => setTimeOpen(false)}
            onPick={(time) => onChange({ ...value, time })}
          />
        </>
      ) : null}
    </>
  );
}

/** The reminders in the order they come, on one line: a dot for each, the item's own badge on its day. */
function ReminderPlan({ days, today, look }: { days: ReminderDay[]; today: CivilDate; look: ReminderFieldProps['look'] }) {
  const { colors } = useTheme();
  if (days.length === 0) return null;
  return (
    <View accessibilityRole="list" accessibilityLabel="Your reminders" style={styles.plan}>
      {days.length > 1 ? <View style={[styles.line, { backgroundColor: colors.border }]} importantForAccessibility="no" /> : null}
      {days.map((day) => (
        <PlanRow key={day.offset} day={day} today={today} look={look} />
      ))}
    </View>
  );
}

function PlanRow({ day, today, look }: { day: ReminderDay; today: CivilDate; look: ReminderFieldProps['look'] }) {
  const { colors, accent, palette } = useTheme();
  const label = offsetLabel(day.offset);
  const coming = day.state === 'coming';
  const [main, aside] = day.date
    ? [formatShortDateFrom(day.date, today), label]
    : [label, day.state === 'waiting' ? 'After the first log' : 'Already passed'];
  const swatch = palette[look.colour];
  return (
    <View accessible accessibilityLabel={`${main}, ${aside}`} style={styles.planRow}>
      <View style={styles.marker}>
        {coming && day.offset === 0 ? (
          <View style={[styles.badge, { backgroundColor: swatch.strip }]}>
            <Icon name={look.icon} color={swatch.onStrip} size={16} />
          </View>
        ) : (
          <View
            style={[
              styles.dot,
              coming
                ? { backgroundColor: accent.strong }
                : { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.textTertiary },
            ]}
          />
        )}
      </View>
      <AppText variant="title" tone={coming ? 'default' : 'secondary'} style={styles.flex} numberOfLines={1}>
        {main}
      </AppText>
      <AppText variant="caption" tone="secondary">
        {aside}
      </AppText>
    </View>
  );
}

/** Says when reminders that are set still won't show, and how to fix it. */
export function PermissionNote({
  state,
  paused,
  onAllow,
}: {
  state: ReturnType<typeof useNotificationPermission>['state'];
  paused: boolean;
  onAllow: () => void;
}) {
  const { colors } = useTheme();
  const note =
    state === 'denied'
      ? { text: 'Notifications are off for Day Counter, so reminders won’t show.', action: 'Open settings', onPress: openNotificationSettings }
      : state === 'undetermined'
        ? { text: 'Allow notifications so your reminders can show.', action: 'Allow', onPress: onAllow }
        : state === 'unsupported'
          ? { text: 'Reminders show on your phone, not here.' }
          : paused
            ? { text: 'Reminders are paused in Settings.' }
            : null;
  if (!note) return null;
  return (
    <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]} accessibilityLiveRegion="polite">
      <Icon name="notifications_paused" color={colors.textSecondary} size={20} />
      <AppText variant="caption" tone="secondary" style={styles.flex}>
        {note.text}
      </AppText>
      {'action' in note && note.action ? (
        <PillButton label={note.action} background={colors.surface} onPress={() => void note.onPress()} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  blocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  plan: {
    gap: spacing.xs,
  },
  /** From the first dot to the last, behind them. */
  line: {
    position: 'absolute',
    left: ICON / 2 - 1,
    top: PLAN_ROW / 2,
    bottom: PLAN_ROW / 2,
    width: 2,
    borderRadius: 1,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: PLAN_ROW,
  },
  marker: {
    width: ICON,
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginLeft: TEXT_INSET,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.row,
  },
  flex: {
    flex: 1,
  },
});
