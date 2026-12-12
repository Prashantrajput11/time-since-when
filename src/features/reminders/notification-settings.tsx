import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import { TimeField } from '@/components/time-field';
import { ToggleRow } from '@/components/toggle-row';
import { useToday } from '@/hooks/use-today';
import { formatCount, formatShortDate, formatTime } from '@/lib/format-date';
import { useActivities, useEvents, usePreference } from '@/services/database';
import { openNotificationSettings } from '@/services/notifications';
import { spacing, useTheme } from '@/theme';

import { planReminders, timeNow } from './reminder-plan';
import { reminderSources, useNotificationPermission } from './use-reminders';

/** Settings → Notifications: whether they can show, a pause switch, the usual time, and what's coming. */
export function NotificationSettings() {
  const { colors } = useTheme();
  const today = useToday();
  const permission = useNotificationPermission();
  const [enabled, setEnabled] = usePreference('reminders');
  const [time, setTime] = usePreference('reminderTime');
  const events = useEvents();
  const activities = useActivities();
  const plan =
    events.status === 'ready' && activities.status === 'ready'
      ? planReminders(reminderSources(events.data, activities.data), { today, now: timeNow() })
      : [];
  const next = plan[0];

  const status =
    permission.state === 'granted'
      ? { text: 'Allowed', action: null }
      : permission.state === 'undetermined'
        ? { text: 'Not allowed yet', action: { label: 'Allow', onPress: () => void permission.request() } }
        : permission.state === 'denied'
          ? { text: 'Off in your phone’s settings', action: { label: 'Open settings', onPress: () => void openNotificationSettings() } }
          : permission.state === 'unsupported'
            ? { text: 'Only on your phone', action: null }
            : { text: '…', action: null };

  const summary =
    enabled === 'off'
      ? 'Paused. Your reminders are kept and come back when you turn this on.'
      : plan.length === 0
        ? 'None coming up. Turn on “Remind me” when you add or edit a day.'
        : `${plan.length === 1 ? '1 coming up' : `${formatCount(plan.length)} coming up`}. Next: “${next.title}”, ${formatShortDate(next.date)} at ${formatTime(next.time)}.`;

  return (
    <View style={styles.section}>
      <SectionHeader title="Notifications" />
      <Card style={styles.card}>
        <View style={styles.row} accessible accessibilityLabel={`Notifications: ${status.text}`}>
          <Icon name="notifications" color={colors.textSecondary} size={22} />
          <View style={styles.flex}>
            <AppText variant="title">Notifications</AppText>
            <AppText variant="caption" tone={permission.state === 'denied' ? 'danger' : 'secondary'}>
              {status.text}
            </AppText>
          </View>
          {status.action ? <PillButton label={status.action.label} onPress={status.action.onPress} /> : null}
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <ToggleRow
          icon="notifications_active"
          label="Reminders"
          description="Pause them all without losing any"
          value={enabled === 'on'}
          onChange={(on) => setEnabled(on ? 'on' : 'off')}
        />
        <AppText variant="caption" tone="secondary" accessibilityLiveRegion="polite">
          {summary}
        </AppText>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <TimeField label="Usual time for new reminders" value={time} onChange={setTime} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
