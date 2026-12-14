import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { PillButton } from '@/components/pill-button';
import { useToday } from '@/hooks/use-today';
import { formatCount } from '@/lib/format-date';
import { snoozeBackupReminder, useBackupAccount, useBackupReminderSnooze } from '@/services/database';
import { googleSupported } from '@/services/google';
import { spacing, useTheme } from '@/theme';

import { backupNotice } from './backup-view';
import { GoogleButton } from './google-button';
import { useSignIn } from './use-sign-in';

/** On Home: offers the backup once there's something to lose, and says when it has stopped working. */
export function BackupNoticeCard({ items }: { items: number }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const { accent, colors } = useTheme();
  const today = useToday();
  const account = useBackupAccount();
  const snoozedOn = useBackupReminderSnooze();
  const { busy, start } = useSignIn();
  const notice = googleSupported ? backupNotice(account, { items, snoozedOn, today }) : null;
  if (!notice) return null;

  if (notice.kind === 'offer') {
    return (
      <Card tint={accent.tint}>
        <AppText variant="title">Don’t lose your days</AppText>
        <AppText tone="secondary">They’re only on this phone. Sign in, and they’re safe if you lose it or remove the app.</AppText>
        <View style={styles.button}>
          <GoogleButton busy={busy} onPress={start} />
        </View>
        {busy ? null : <PillButton label="Not now" background={colors.surface} onPress={() => void snoozeBackupReminder(db, today)} />}
      </Card>
    );
  }
  if (notice.kind === 'signIn') {
    return (
      <Card>
        <AppText variant="title">Your days aren’t being saved</AppText>
        <AppText tone="secondary">Google needs you to sign in again.</AppText>
        <GoogleButton busy={busy} onPress={start} />
      </Card>
    );
  }
  return (
    <Card>
      <AppText variant="title">Your days aren’t being saved</AppText>
      <AppText tone="secondary">{`The backup hasn’t worked for ${formatCount(notice.days)} days.`}</AppText>
      <PillButton label="See why" onPress={() => router.navigate('/settings')} />
    </Card>
  );
}

/** On the empty Home: the way back for someone who used the app before. */
export function RestoreCard() {
  const account = useBackupAccount();
  const { busy, start } = useSignIn();
  if (!googleSupported || account) return null;
  return (
    <Card>
      <AppText variant="title">Used Days Tracker before?</AppText>
      <AppText tone="secondary">Sign in to bring your days back.</AppText>
      <GoogleButton busy={busy} onPress={start} />
    </Card>
  );
}

const styles = StyleSheet.create({
  button: {
    marginVertical: spacing.xs,
  },
});
