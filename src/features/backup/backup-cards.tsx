import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import type { IconName } from '@/domain/models';
import { useToday } from '@/hooks/use-today';
import { formatCount } from '@/lib/format-date';
import { snoozeBackupReminder, useBackupAccount, useBackupReminderSnooze } from '@/services/database';
import { googleSupported } from '@/services/google';
import { radii, spacing, useTheme } from '@/theme';

import { backupNotice } from './backup-view';
import { GoogleButton } from './google-button';
import { useSignIn } from './use-sign-in';

/** A short notice with an icon, words and its buttons: the backup cards on Home. */
function Banner({
  icon,
  iconColour,
  iconBackground,
  title,
  text,
  children,
}: {
  icon: IconName;
  iconColour: string;
  iconBackground: string;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <Card style={styles.banner}>
      <View style={styles.top}>
        <View style={[styles.tile, { backgroundColor: iconBackground }]}>
          <Icon name={icon} color={iconColour} size={22} />
        </View>
        <View style={styles.words}>
          <AppText variant="bodyStrong">{title}</AppText>
          <AppText variant="caption" tone="secondary">
            {text}
          </AppText>
        </View>
      </View>
      <View style={styles.actions}>{children}</View>
    </Card>
  );
}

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
      <Banner
        icon="cloud_off"
        iconColour={accent.strong}
        iconBackground={accent.tint}
        title="Don’t lose your days"
        text="They’re only on this phone. Sign in, and they’re safe if you lose it or remove the app."
      >
        <GoogleButton busy={busy} onPress={start} />
        {busy ? null : <PillButton label="Not now" onPress={() => void snoozeBackupReminder(db, today)} />}
      </Banner>
    );
  }
  if (notice.kind === 'signIn') {
    return (
      <Banner
        icon="sync_problem"
        iconColour={colors.danger}
        iconBackground={colors.surfaceMuted}
        title="Your days aren’t being saved"
        text="Google needs you to sign in again."
      >
        <GoogleButton busy={busy} onPress={start} />
      </Banner>
    );
  }
  return (
    <Banner
      icon="sync_problem"
      iconColour={colors.danger}
      iconBackground={colors.surfaceMuted}
      title="Your days aren’t being saved"
      text={`The backup hasn’t worked for ${formatCount(notice.days)} days.`}
    >
      <PillButton label="See why" onPress={() => router.navigate('/settings')} />
    </Banner>
  );
}

/** On the empty Home: the way back for someone who used the app before. */
/** On the first Home: one row, for someone coming back to the app. */
export function RestoreCard() {
  const { colors } = useTheme();
  const account = useBackupAccount();
  const { busy, start } = useSignIn();
  if (!googleSupported || account) return null;
  return (
    <View style={[styles.restore, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.restoreWords}>
        <AppText variant="bodyStrong">Used Days Tracker before?</AppText>
        <AppText variant="caption" tone="secondary">
          Sign in to bring your days back.
        </AppText>
      </View>
      <GoogleButton busy={busy} onPress={start} compact />
    </View>
  );
}

const styles = StyleSheet.create({
  restore: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.page,
    borderWidth: StyleSheet.hairlineWidth,
  },
  restoreWords: {
    flexGrow: 1,
    flexBasis: 160,
    gap: 2,
  },
  banner: {
    borderRadius: radii.page,
    padding: spacing.lg,
    gap: spacing.md,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: {
    flex: 1,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
