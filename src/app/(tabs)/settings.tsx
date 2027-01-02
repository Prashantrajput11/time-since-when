import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Fragment, type ReactNode } from 'react';
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { AppText, Em } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { SectionHeader } from '@/components/section-header';
import { SegmentedControl } from '@/components/segmented-control';
import { ACCENT_KEYS, type AccentKey, type AppearancePreference, type IconName } from '@/domain/models';
import { AccountSettings } from '@/features/backup/account-settings';
import { ProCard } from '@/features/pro/pro-card';
import { usePro } from '@/features/pro/pro-state';
import { NotificationSettings } from '@/features/reminders/notification-settings';
import { ThemePicker } from '@/features/themes/theme-picker';
import { WidgetSettings } from '@/features/widgets/widget-settings';
import { formatCount } from '@/lib/format-date';
import { haptics } from '@/lib/haptics';
import { openPage, PRIVACY_POLICY_URL } from '@/lib/links';
import { useArchive, useBackupAccount, useCategories, usePreference, type WeekStart } from '@/services/database';
import { accents, radii, spacing, THEME_NAMES, useTheme } from '@/theme';

const APPEARANCE_OPTIONS = [
  { value: 'system', label: 'System', icon: 'contrast' },
  { value: 'light', label: 'Light', icon: 'light_mode' },
  { value: 'dark', label: 'Dark', icon: 'dark_mode' },
] as const satisfies readonly { value: AppearancePreference; label: string; icon: IconName }[];

const WEEK_START_OPTIONS = [
  { value: 'monday', label: 'Monday' },
  { value: 'sunday', label: 'Sunday' },
] as const satisfies readonly { value: WeekStart; label: string }[];

const FEEDBACK_EMAIL = 'prashanttanwar.work@gmail.com';
const PACKAGE = Constants.expoConfig?.android?.package ?? 'com.prashantdev11.daystracker';
const PLAY_URL = `https://play.google.com/store/apps/details?id=${PACKAGE}`;
const VERSION = Constants.expoConfig?.version ?? '—';
const APP_NAME = Constants.expoConfig?.name ?? 'Days Tracker';

/** The Play Store app, or its web page if the phone has none. Android only. */
const rateApp = () => {
  Linking.openURL(`market://details?id=${PACKAGE}`).catch(() => openPage(PLAY_URL));
};

const sendFeedback = () => {
  const subject = encodeURIComponent(`${APP_NAME} feedback (version ${VERSION})`);
  Linking.openURL(`mailto:${FEEDBACK_EMAIL}?subject=${subject}`).catch(() =>
    Alert.alert('No email app found', `Write to ${FEEDBACK_EMAIL}. Thank you!`),
  );
};

const shareApp = () =>
  void Share.share({ message: `${APP_NAME}: count down to the days that matter, and up from the ones that changed things. ${PLAY_URL}` }).catch(
    () => {},
  );

const ACCENT_LABELS: Record<AccentKey, string> = {
  terracotta: 'Terracotta',
  sage: 'Sage',
  sky: 'Sky',
  lavender: 'Lavender',
  clay: 'Clay',
};

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, appearance, setAppearance, themeKey } = useTheme();
  // Builds without Pro have no Pro themes, so no theme choice.
  const { shown: themesShown } = usePro();
  const [weekStart, setWeekStart] = usePreference('weekStart');
  const categories = useCategories();
  const archive = useArchive();
  const account = useBackupAccount();
  const customCount = categories.status === 'ready' ? categories.data.filter((category) => category.isCustom).length : 0;
  const archivedCount = archive.status === 'ready' ? archive.data.events.length + archive.data.activities.length : 0;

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
      <ProCard />

      <AccountSettings />

      <View style={styles.section}>
        <SectionHeader title="Appearance" />
        <Card style={styles.groups}>
          {themesShown ? (
            <>
              <View style={styles.group}>
                <RowLabel icon="palette" label="Theme" value={THEME_NAMES[themeKey]} />
                <ThemePicker />
              </View>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
            </>
          ) : null}
          <View style={styles.group}>
            <RowLabel icon={themesShown ? 'contrast' : 'palette'} label={themesShown ? 'Light or dark' : 'Theme'} />
            <SegmentedControl
              accessibilityLabel={themesShown ? 'Light or dark' : 'Theme'}
              options={APPEARANCE_OPTIONS}
              value={appearance}
              onChange={setAppearance}
            />
          </View>
          {/* The Pro themes bring their own highlight colour. */}
          {themeKey === 'classic' ? (
            <>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <AccentPicker />
            </>
          ) : null}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Your days" />
        <Rows>
          <LinkRow
            icon="sell"
            label="Categories"
            value={customCount === 0 ? 'Built in only' : `${formatCount(customCount)} of your own`}
            onPress={() => router.push('/categories')}
          />
          <LinkRow
            icon="inventory_2"
            label="Archive"
            value={archivedCount === 0 ? 'Empty' : formatCount(archivedCount)}
            onPress={() => router.push('/archive')}
          />
        </Rows>
      </View>

      <NotificationSettings />

      <WidgetSettings />

      <View style={styles.section}>
        <SectionHeader title="Calendar" />
        <Card style={styles.group}>
          <RowLabel icon="calendar_view_week" label="Week starts on" />
          <SegmentedControl accessibilityLabel="Week starts on" options={WEEK_START_OPTIONS} value={weekStart} onChange={setWeekStart} />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title="About" />
        <Rows>
          {Platform.OS === 'android' ? <LinkRow icon="star" label="Rate on Google Play" onPress={rateApp} external /> : null}
          <LinkRow icon="mail" label="Send feedback" onPress={sendFeedback} external />
          <LinkRow icon="share" label="Share Days Tracker" onPress={shareApp} external />
          <LinkRow icon="policy" label="Privacy policy" onPress={() => openPage(PRIVACY_POLICY_URL)} external />
          <InfoRow icon="shield" label="Your data" value={account ? 'This phone and your Drive' : 'Only on this phone'} />
        </Rows>
      </View>

      <Footer />
    </Screen>
  );
}

/** An icon and a label above a control. */
function RowLabel({ icon, label, value }: { icon: IconName; label: string; value?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.rowLabel}>
      <Icon name={icon} color={colors.textSecondary} size={22} />
      <AppText variant="title" style={styles.flex}>
        {label}
      </AppText>
      {value ? <AppText tone="secondary">{value}</AppText> : null}
    </View>
  );
}

/** Five colour circles; the chosen one has a ring, and its name shows beside the label. */
function AccentPicker() {
  const { scheme, colors, accentKey, setAccentKey } = useTheme();
  return (
    <View style={styles.group}>
      <RowLabel icon="format_paint" label="Accent" value={ACCENT_LABELS[accentKey]} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Accent colour" style={styles.circles}>
        {ACCENT_KEYS.map((key) => {
          const selected = key === accentKey;
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityLabel={ACCENT_LABELS[key]}
              accessibilityState={{ checked: selected }}
              hitSlop={4}
              onPress={() => {
                if (selected) return;
                haptics.tap();
                setAccentKey(key);
              }}
              style={[styles.circleRing, { borderColor: selected ? colors.text : 'transparent' }]}
            >
              <View style={[styles.circle, { backgroundColor: accents[scheme][key].strong }]}>
                {selected ? <Icon name="check" color={accents[scheme][key].onStrong} size={20} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A card of rows with hairlines between them. */
function Rows({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <Card flush>
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={[styles.divider, styles.inset, { backgroundColor: colors.border }]} /> : null}
          {row}
        </Fragment>
      ))}
    </Card>
  );
}

function LinkRow({
  icon,
  label,
  value,
  external,
  onPress,
}: {
  icon: IconName;
  label: string;
  value?: string;
  /** Leaves the app: an arrow out instead of a chevron. */
  external?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={styles.link}
    >
      <Icon name={icon} color={colors.textSecondary} size={22} />
      <AppText variant="title" style={styles.flex}>
        {label}
      </AppText>
      {value ? <AppText tone="secondary">{value}</AppText> : null}
      <Icon name={external ? 'north_east' : 'chevron_right'} color={colors.textTertiary} size={external ? 18 : 22} />
    </Pressable>
  );
}

function InfoRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.link}>
      <Icon name={icon} color={colors.textSecondary} size={22} />
      <AppText variant="title" style={styles.flex}>
        {label}
      </AppText>
      <AppText tone="secondary" style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

/** The app's icon, name and version, at the very bottom. */
function Footer() {
  return (
    <View style={styles.footer} accessible accessibilityLabel={`${APP_NAME}, version ${VERSION}`}>
      <Image source={require('@/assets/images/icon.png')} style={styles.appIcon} accessible={false} />
      <AppText variant="bodyStrong">{APP_NAME}</AppText>
      <AppText variant="caption" tone="secondary">
        Version {VERSION}
      </AppText>
    </View>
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
  rowLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  circles: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  circleRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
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
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
  footer: {
    alignItems: 'center',
    gap: 2,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  appIcon: {
    width: 56,
    height: 56,
    borderRadius: radii.row,
    marginBottom: spacing.sm,
  },
});
