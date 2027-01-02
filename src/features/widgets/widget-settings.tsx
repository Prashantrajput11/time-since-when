import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import type { IconName } from '@/domain/models';
import { usePro } from '@/features/pro/pro-state';
import { formatCount } from '@/lib/format-date';
import { getPlacedWidgets, openWidgetStudio, widgetsSupported, type PlacedWidgets, type WidgetSize } from '@/services/widgets';
import { spacing, useTheme } from '@/theme';

/** Names as the home screen's widget list shows them (the module's strings.xml), so they're easy to find there. */
const WIDGETS: readonly { size: WidgetSize; label: string; caption: string; icon: IconName }[] = [
  { size: 'small', label: 'Poster', caption: 'One day in one of 16 designs, at any size', icon: 'crop_square' },
  { size: 'medium', label: 'Journey', caption: 'A bar that fills as the day gets closer', icon: 'flight' },
  { size: 'large', label: 'Coming up', caption: 'Your next few days in a list', icon: 'view_agenda' },
];

/** Settings → Home screen widgets: the three widgets, how many are placed, and the studio to design one. Android only. */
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
  const { colors } = useTheme();
  const { shown: proShown } = usePro();
  const placed = usePlacedWidgets();

  const guidance = [
    'Design one here and add it, or touch and hold an empty spot on your home screen, tap Widgets, and find Days Tracker.',
    'Each one counts the days by itself, even when the app is closed. To change a widget, touch and hold it.',
    proShown ? 'Nine of the poster designs and the fonts come with Pro.' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <View style={styles.section}>
      <SectionHeader title="Home screen widgets" />
      <Card style={styles.card}>
        {WIDGETS.map(({ size, label, caption, icon }, index) => {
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
                <PillButton
                  label="Design"
                  accessibilityLabel={`Design a “${label}” widget and add it to your home screen`}
                  onPress={() => openWidgetStudio(size)}
                />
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
});
