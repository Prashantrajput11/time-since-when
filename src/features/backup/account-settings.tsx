import { useSQLiteContext } from 'expo-sqlite';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import { useToday } from '@/hooks/use-today';
import { useBackupAccount, type BackupAccount } from '@/services/database';
import { googleSupported } from '@/services/google';
import { spacing, useTheme } from '@/theme';

import { deleteBackup, describeFailure, runBackup, signOut, useBackupStatus } from './backup-runner';
import { formatMoment } from './backup-view';
import { GoogleButton } from './google-button';
import { useSignIn } from './use-sign-in';

/** Settings → Account: sign in with Google, so the days are saved in the user's own Drive. */
export function AccountSettings() {
  const account = useBackupAccount();
  if (!googleSupported) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title="Account" />
      {account ? <SignedIn account={account} /> : <SignedOut />}
    </View>
  );
}

function SignedOut() {
  const { accent } = useTheme();
  const { busy, start } = useSignIn();
  return (
    <Card tint={accent.tint}>
      <AppText variant="heading">Don’t lose your days</AppText>
      <AppText tone="secondary">
        Sign in and they’re saved by themselves. If you change phones or remove the app, sign in again and they come back.
      </AppText>
      <View style={styles.button}>
        <GoogleButton busy={busy} onPress={start} />
      </View>
      <AppText variant="caption" tone="secondary">
        They’re kept in your own Google Drive, in a folder only for Days Tracker. The app can’t see your other files.
      </AppText>
    </Card>
  );
}

function SignedIn({ account }: { account: BackupAccount }) {
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const today = useToday();
  const { running, error } = useBackupStatus();
  const { busy, start } = useSignIn();

  const state = running
    ? { icon: 'cloud_upload', title: 'Saving…', detail: 'Keep the app open for a moment.', tone: 'secondary' as const }
    : account.needsSignIn
      ? { icon: 'cloud_off', title: 'Backup is paused', detail: 'Google needs you to sign in again.', tone: 'danger' as const }
      : error || account.failingSince
        ? { icon: 'cloud_off', title: 'Not saved yet', detail: `${error ?? 'The last try didn’t work.'} It’s tried again by itself.`, tone: 'danger' as const }
        : account.lastBackupAt
          ? { icon: 'cloud_done', title: 'Your days are saved', detail: `Last saved ${formatMoment(account.lastBackupAt, today)}`, tone: 'secondary' as const }
          : { icon: 'cloud_done', title: 'Backup is on', detail: 'Your days are saved as you add them.', tone: 'secondary' as const };

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your days stay on this phone and in your Google Drive, but new changes won’t be saved there.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', onPress: () => void signOut(db) },
    ]);
  const confirmDelete = () =>
    Alert.alert(
      'Delete your backup?',
      'Everything Days Tracker saved in your Google Drive is deleted and you’re signed out. The days on this phone stay. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteBackup(db).then(
              () => Alert.alert('Backup deleted', 'Your days are now only on this phone.'),
              (reason: unknown) => Alert.alert('Couldn’t delete the backup', describeFailure(reason)),
            );
          },
        },
      ],
    );

  return (
    <Card style={styles.card}>
      <View style={styles.row} accessible accessibilityLabel={`Signed in as ${account.name ?? ''} ${account.email}`}>
        <Icon name="account_circle" color={colors.textSecondary} size={22} />
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={1}>
            {account.name ?? 'Signed in'}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {account.email}
          </AppText>
        </View>
      </View>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.row}>
        <Icon name={state.icon} color={colors.textSecondary} size={22} />
        <View style={styles.flex} accessible accessibilityLiveRegion="polite">
          <AppText variant="title">{state.title}</AppText>
          <AppText variant="caption" tone={state.tone}>
            {state.detail}
          </AppText>
        </View>
        {running || account.needsSignIn ? null : <PillButton label="Save now" onPress={() => void runBackup(db, { force: true })} />}
      </View>
      {account.needsSignIn ? <GoogleButton busy={busy} onPress={start} /> : null}
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.actions}>
        <PillButton label="Sign out" onPress={confirmSignOut} />
        <PillButton label="Delete my backup" onPress={confirmDelete} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  button: {
    marginVertical: spacing.sm,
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
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
