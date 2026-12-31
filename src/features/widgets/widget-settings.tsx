import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import type { IconName } from '@/domain/models';
import { formatCount } from '@/lib/format-date';
import { canPinWidgets, getPlacedWidgets, pinWidget, widgetsSupported, type PlacedWidgets, type WidgetSize } from '@/services/widgets';
import { spacing, useTheme } from '@/theme';

/** Labels as the home screen's widget list shows them (the module's strings.xml), so they're easy to find there. */
const SIZES: readonly { size: WidgetSize; label: string; caption: string; icon: IconName }[] = [
  { size: 'small', label: 'One day', caption: 'Small: one item', icon: 'crop_square' },
  { size: 'medium', label: 'A few days', caption: 'Medium: up to three, side by side', icon: 'view_column' },
  { size: 'large', label: 'Your days', caption: 'Large: a list of up to eight', icon: 'view_agenda' },
];

/** Settings → Home screen widgets: the three sizes, how many are placed, and how to add one. Android only. */
export function WidgetSettings() {
  return widgetsSupported ? <WidgetSettingsCard /> : null;
}

/** Placed widgets, read again whenever the app comes back to the front (e.g. after adding one). */
function usePlacedWidgets(): PlacedWidgets | null {
  const [placed, setPlaced] = useState(getPlacedWidgets);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setPlaced(getPlacedWidgets());
      // The home screen places a widget just after its prompt closes, so look once more.
      clearTimeout(timer);
      timer = setTimeout(() => setPlaced(getPlacedWidgets()), 1500);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return placed;
}

function WidgetSettingsCard() {
  const router = useRouter();
  const { colors } = useTheme();
  const placed = usePlacedWidgets();
  const [canPin] = useState(canPinWidgets);

  const how = 'touch and hold an empty spot on your home screen, tap Widgets, and find Days Tracker.';
  const guidance = [
    canPin ? `You can also ${how}` : `To add one, ${how}`,
    'Each one counts the days by itself, even when the app is closed. To change what a widget shows, touch and hold it.',
  ].join(' ');

  return (
    <View style={styles.section}>
      <SectionHeader title="Home screen widgets" />
      <Card style={styles.card}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Widget Studio. Every design, previewed with your days"
          onPress={() => router.push('/widgets')}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.label}>
            <Icon name="palette" color={colors.textSecondary} size={22} />
            <View style={styles.flex}>
              <AppText variant="title">Widget Studio</AppText>
              <AppText variant="caption" tone="secondary">
                Every design, previewed with your days
              </AppText>
            </View>
          </View>
          <Icon name="chevron_right" color={colors.textTertiary} size={22} />
        </Pressable>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        {SIZES.map(({ size, label, caption, icon }, index) => {
          const count = placed?.[size] ?? 0;
          const status = count === 0 ? caption : `${caption} · ${formatCount(count)} on your home screen`;
          return (
            <View key={size} style={styles.group}>
              {index > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
              <View style={styles.row}>
                <View style={styles.label} accessible accessibilityLabel={`“${label}” widget. ${status}`}>
                  <Icon name={icon} color={colors.textSecondary} size={22} />
                  <View style={styles.flex}>
                    <AppText variant="title">{label}</AppText>
                    <AppText variant="caption" tone="secondary">
                      {status}
                    </AppText>
                  </View>
                </View>
                {canPin ? (
                  <PillButton
                    label="Add"
                    accessibilityLabel={`Add the “${label}” widget to your home screen`}
                    onPress={() => void pinWidget(size).catch(() => {})}
                  />
                ) : null}
              </View>
            </View>
          );
        })}
        <AppText variant="caption" tone="secondary">
          {guidance}
        </AppText>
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
  group: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  label: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
});
