import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ToggleChipGroup } from '@/components/chip-group';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { TimeField } from '@/components/time-field';
import { ToggleRow } from '@/components/toggle-row';
import type { ReminderSettings } from '@/domain/models';
import { FieldError, FormDivider } from '@/features/common/form-parts';
import { useToday } from '@/hooks/use-today';
import { formatShortDate, formatTime } from '@/lib/format-date';
import { usePreference } from '@/services/database';
import { openNotificationSettings } from '@/services/notifications';
import { radii, spacing, useTheme } from '@/theme';

import { offsetLabel, REMINDER_OFFSETS, reminderBlocker, remindersFor, timeNow, type ReminderSource } from './reminder-plan';
import { useNotificationPermission } from './use-reminders';

const OFFSET_OPTIONS = REMINDER_OFFSETS.map((days) => ({ value: days, label: offsetLabel(days) }));

const DESCRIPTIONS: Record<ReminderSource['kind'], string> = {
  countdown: 'A nudge on the day, or before it',
  since: 'Before each anniversary',
  activity: 'When it’s due, or before',
};

interface ReminderFieldProps {
  value: ReminderSettings | null;
  onChange: (value: ReminderSettings | null) => void;
  /** The item as the form has it now: says whether it can have reminders and when the next comes. */
  source: ReminderSource;
  error?: string;
}

/** "Remind me", then which days before and at what time. Asks for permission when first turned on. */
export function ReminderField({ value, onChange, source, error }: ReminderFieldProps) {
  const { colors } = useTheme();
  const today = useToday();
  const [defaultTime] = usePreference('reminderTime');
  const [enabled] = usePreference('reminders');
  const permission = useNotificationPermission();
  const blocker = reminderBlocker(source);

  if (blocker) {
    return (
      <View style={styles.blocked}>
        <Icon name="notifications_off" color={colors.textSecondary} size={22} />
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

  const next = value ? remindersFor({ ...source, reminders: value }, { today, now: timeNow() }, 1)[0] : undefined;
  const nextText = next
    ? `Next: ${formatShortDate(next.date)} at ${formatTime(next.time)}`
    : source.kind === 'activity' && !source.lastDone
      ? 'They start once you’ve logged it.'
      : value && value.offsetsDays.length > 0
        ? 'None coming up: these days have passed.'
        : null;

  return (
    <>
      <ToggleRow icon="notifications" label="Remind me" description={DESCRIPTIONS[source.kind]} value={value !== null} onChange={turnOn} />
      {value ? (
        <View style={styles.group}>
          <ToggleChipGroup
            accessibilityLabel="When to remind you"
            options={OFFSET_OPTIONS}
            values={value.offsetsDays}
            onChange={(offsetsDays) => onChange({ ...value, offsetsDays: [...offsetsDays].sort((a, b) => a - b) })}
          />
          <FieldError message={error} />
          <FormDivider />
          <TimeField label="At" value={value.time} onChange={(time) => onChange({ ...value, time })} />
          {nextText ? (
            <AppText variant="label" tone="accent">
              {nextText}
            </AppText>
          ) : null}
          <PermissionNote state={permission.state} paused={enabled === 'off'} onAllow={() => void permission.request()} />
        </View>
      ) : null}
    </>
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
      ? { text: 'Notifications are off for Days Tracker, so reminders won’t show.', action: 'Open settings', onPress: openNotificationSettings }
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
  group: {
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  blocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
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
