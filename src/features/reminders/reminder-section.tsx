import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { PillButton } from '@/components/pill-button';
import { DetailRows, DetailSection } from '@/features/common/detail-parts';
import { useToday } from '@/hooks/use-today';
import { formatShortDate, formatTime } from '@/lib/format-date';
import { usePreference } from '@/services/database';
import { spacing } from '@/theme';

import { PermissionNote } from './reminder-field';
import { describeOffsets, reminderBlocker, remindersFor, timeNow, type ReminderSource } from './reminder-plan';
import { useNotificationPermission } from './use-reminders';

/** On a detail screen: when reminders come and the next one, or a way to set one. Hidden when the item can't have them. */
export function ReminderSection({ source, archived, onEdit }: { source: ReminderSource; archived: boolean; onEdit: () => void }) {
  const today = useToday();
  const [enabled] = usePreference('reminders');
  const permission = useNotificationPermission();
  if (reminderBlocker(source)) return null;

  const settings = source.reminders;
  if (!settings || settings.offsetsDays.length === 0) {
    return (
      <DetailSection title="Reminders">
        <Card style={styles.off}>
          <AppText tone="secondary" style={styles.flex}>
            Off
          </AppText>
          <PillButton icon="notifications" label="Set a reminder" onPress={onEdit} />
        </Card>
      </DetailSection>
    );
  }

  const next = archived ? undefined : remindersFor(source, { today, now: timeNow() }, 1)[0];
  const nextText = archived
    ? 'Paused while archived'
    : next
      ? `${formatShortDate(next.date)}, ${formatTime(next.time)}`
      : source.kind === 'activity' && !source.lastDone
        ? 'After the first log'
        : 'None coming up';
  return (
    <DetailSection title="Reminders">
      <DetailRows
        rows={[
          ['When', `${describeOffsets(settings.offsetsDays)}, ${formatTime(settings.time)}`],
          ['Next', nextText],
        ]}
      />
      {archived ? null : (
        <View style={styles.note}>
          <PermissionNote state={permission.state} paused={enabled === 'off'} onAllow={() => void permission.request()} />
        </View>
      )}
    </DetailSection>
  );
}

const styles = StyleSheet.create({
  off: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  flex: {
    flex: 1,
  },
  note: {
    marginTop: -spacing.xs,
  },
});
