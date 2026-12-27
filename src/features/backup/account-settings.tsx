import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import { useToday } from '@/hooks/use-today';
import { useBackupAccount, type BackupAccount } from '@/services/database';
import { googleSupported } from '@/services/google';
import { fonts, radii, spacing, useTheme } from '@/theme';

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
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.tile, { backgroundColor: accent.tint }]}>
          <Icon name="cloud_off" color={accent.strong} size={22} />
        </View>
        <View style={styles.flex}>
          <AppText variant="title">Don’t lose your days</AppText>
          <AppText variant="caption" tone="secondary">
            Sign in and they’re saved by themselves. Change phones, sign in again, and they come back.
          </AppText>
        </View>
      </View>
      <GoogleButton busy={busy} onPress={start} />
      <AppText variant="caption" tone="secondary">
        They’re kept in your own Google Drive, in a folder only for Days Tracker. The app can’t see your other files.
      </AppText>
    </Card>
  );
}

function SignedIn({ account }: { account: BackupAccount }) {
  const { colors, accent } = useTheme();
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

  const initial = (account.name ?? account.email).trim().charAt(0).toUpperCase() || '?';
  return (
    <Card style={styles.card}>
      <View style={styles.row} accessible accessibilityLabel={`Signed in as ${account.name ?? ''} ${account.email}`}>
        <View style={[styles.avatar, { backgroundColor: accent.tint }]}>
          <AppText style={[styles.initial, { color: accent.strong }]}>{initial}</AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={1}>
            {account.name ?? 'Signed in'}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {account.email}
          </AppText>
        </View>
      </View>
      <View style={[styles.status, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name={state.icon} color={state.tone === 'danger' ? colors.danger : colors.textSecondary} size={20} />
        <View style={styles.flex} accessible accessibilityLiveRegion="polite">
          <AppText variant="label">{state.title}</AppText>
          <AppText variant="caption" tone={state.tone}>
            {state.detail}
          </AppText>
        </View>
        {running || account.needsSignIn ? null : (
          <PillButton label="Save now" background={colors.surface} onPress={() => void runBackup(db, { force: true })} />
        )}
      </View>
      {account.needsSignIn ? <GoogleButton busy={busy} onPress={start} /> : null}
      <View style={styles.actions}>
        <TextButton label="Sign out" onPress={confirmSignOut} />
        <TextButton label="Delete my backup" danger onPress={confirmDelete} />
      </View>
    </Card>
  );
}

function TextButton({ label, danger, onPress }: { label: string; danger?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" android_ripple={{ color: colors.ripple }} hitSlop={6} onPress={onPress} style={styles.textButton}>
      <AppText variant="label" tone={danger ? 'danger' : 'accent'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.lg,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.titles,
    fontSize: 22,
    lineHeight: 26,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radii.row,
  },
  textButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.button,
    overflow: 'hidden',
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
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginLeft: -spacing.sm,
    marginVertical: -spacing.sm,
  },
});
