import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Em } from '@/components/app-text';
import { Card } from '@/components/card';
import { ChipGroup } from '@/components/chip-group';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { SectionHeader } from '@/components/section-header';
import { ACCENT_KEYS, type AccentKey, type AppearancePreference, type IconName } from '@/domain/models';
import { AccountSettings } from '@/features/backup/account-settings';
import { NotificationSettings } from '@/features/reminders/notification-settings';
import { WidgetSettings } from '@/features/widgets/widget-settings';
import { formatCount } from '@/lib/format-date';
import { useArchive, useBackupAccount, useCategories, usePreference, type WeekStart } from '@/services/database';
import { accents, spacing, useTheme } from '@/theme';

const APPEARANCE_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: AppearancePreference; label: string }[];

const WEEK_START_OPTIONS = [
  { value: 'monday', label: 'Monday' },
  { value: 'sunday', label: 'Sunday' },
] as const satisfies readonly { value: WeekStart; label: string }[];

const PRIVACY_POLICY_URL = 'https://prashantrajput11.github.io/days-tracker-privacy/';
const openPrivacyPolicy = () =>
  void openBrowserAsync(PRIVACY_POLICY_URL).catch(() => Alert.alert('Couldn’t open the page', PRIVACY_POLICY_URL));

const ACCENT_LABELS: Record<AccentKey, string> = {
  terracotta: 'Terracotta',
  sage: 'Sage',
  sky: 'Sky',
  lavender: 'Lavender',
  clay: 'Clay',
};

export default function SettingsScreen() {
  const router = useRouter();
  const { scheme, colors, appearance, setAppearance, accentKey, setAccentKey } = useTheme();
  const [weekStart, setWeekStart] = usePreference('weekStart');
  const categories = useCategories();
  const archive = useArchive();
  const account = useBackupAccount();
  const customCount = categories.status === 'ready' ? categories.data.filter((category) => category.isCustom).length : 0;
  const archivedCount = archive.status === 'ready' ? archive.data.events.length + archive.data.activities.length : 0;
  const accentOptions = ACCENT_KEYS.map((key) => ({ value: key, label: ACCENT_LABELS[key], swatch: accents[scheme][key].strong }));

  return (
    <Screen
      kicker="Settings"
      title={
        <>
          Make it <Em>yours</Em>
        </>
      }
      titleLabel="Settings"
    >
      <AccountSettings />

      <View style={styles.section}>
        <SectionHeader title="Appearance" />
        <Card style={styles.groups}>
          <View style={styles.group}>
            <AppText variant="kicker" tone="secondary">
              Theme
            </AppText>
            <ChipGroup accessibilityLabel="Theme" options={APPEARANCE_OPTIONS} value={appearance} onChange={setAppearance} />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.group}>
            <AppText variant="kicker" tone="secondary">
              Accent
            </AppText>
            <ChipGroup accessibilityLabel="Accent colour" options={accentOptions} value={accentKey} onChange={setAccentKey} />
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Your days" />
        <Card flush>
          <LinkRow
            icon="sell"
            label="Categories"
            value={customCount === 0 ? 'Built in only' : `${formatCount(customCount)} of your own`}
            onPress={() => router.push('/categories')}
          />
          <View style={[styles.divider, styles.inset, { backgroundColor: colors.border }]} />
          <LinkRow
            icon="inventory_2"
            label="Archive"
            value={archivedCount === 0 ? 'Empty' : formatCount(archivedCount)}
            onPress={() => router.push('/archive')}
          />
        </Card>
      </View>

      <NotificationSettings />

      <WidgetSettings />

      <View style={styles.section}>
        <SectionHeader title="Calendar" />
        <Card style={styles.group}>
          <AppText variant="kicker" tone="secondary">
            Week starts on
          </AppText>
          <ChipGroup accessibilityLabel="Week starts on" options={WEEK_START_OPTIONS} value={weekStart} onChange={setWeekStart} />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="About" />
        <Card>
          <View style={styles.row}>
            <AppText>Version</AppText>
            <AppText tone="secondary">{Constants.expoConfig?.version ?? '—'}</AppText>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.row}>
            <AppText>Your data</AppText>
            <AppText tone="secondary">{account ? 'This phone and your Drive' : 'Only on this phone'}</AppText>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Pressable accessibilityRole="link" hitSlop={spacing.md} onPress={openPrivacyPolicy} style={styles.row}>
            <AppText>Privacy policy</AppText>
            <Icon name="chevron_right" color={colors.textTertiary} size={22} />
          </Pressable>
        </Card>
      </View>
    </Screen>
  );
}

function LinkRow({ icon, label, value, onPress }: { icon: IconName; label: string; value: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={styles.link}
    >
      <Icon name={icon} color={colors.textSecondary} size={22} />
      <AppText variant="title" style={styles.flex}>
        {label}
      </AppText>
      <AppText tone="secondary">{value}</AppText>
      <Icon name="chevron_right" color={colors.textTertiary} size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  groups: {
    gap: spacing.lg,
  },
  group: {
    gap: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  inset: {
    marginLeft: spacing.xl + 22 + spacing.md,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingHorizontal: spacing.xl,
  },
  flex: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 24,
  },
});
