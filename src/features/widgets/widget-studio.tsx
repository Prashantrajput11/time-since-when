import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { SectionHeader } from '@/components/section-header';
import { SegmentedControl } from '@/components/segmented-control';
import { useSnackbar } from '@/components/snackbar';
import { TopBar } from '@/components/top-bar';
import { canApply } from '@/features/pro/access-policy';
import { PRO_LAUNCHED } from '@/features/pro/config';
import { usePro } from '@/features/pro/pro-provider';
import { canPinWidgets, pinWidget, type WidgetSetup, type WidgetSize } from '@/services/widgets';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { ScaledPreview } from './scaled-preview';
import { DEFAULT_NEW_STYLE, LEGACY_WIDGET_STYLE, offeredWidgetStyles, widgetStyle, type WidgetStyleId, type WidgetStyleInfo } from './widget-styles';

const SIZES = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
] as const;

/** New designs first, the original look last. */
function galleryOrder(styles: readonly WidgetStyleInfo[]): WidgetStyleInfo[] {
  return [...styles.filter((style) => style.id !== LEGACY_WIDGET_STYLE), ...styles.filter((style) => style.id === LEGACY_WIDGET_STYLE)];
}

/**
 * Settings → Home screen widgets → Widget Studio: every design, previewed with the
 * user's own days at each size, and "Add to home screen". Opened with `?item=<key>`
 * from an item, it previews and adds a widget for that item alone.
 */
export function WidgetStudioScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useTheme();
  const { width } = useWindowDimensions();
  const { item } = useLocalSearchParams<{ item?: string }>();
  const { pro } = usePro();
  const snackbar = useSnackbar({ bottom: insets.bottom + spacing.xl });
  const [size, setSize] = useState<WidgetSize>('small');
  const [styleId, setStyleId] = useState<WidgetStyleId>(DEFAULT_NEW_STYLE);
  const [canPin] = useState(canPinWidgets);

  const designs = galleryOrder(offeredWidgetStyles(PRO_LAUNCHED));
  const chosen = widgetStyle(styleId);
  const locked = !canApply(chosen.tier, pro);
  const setupFor = (style: WidgetStyleId): WidgetSetup => ({
    keys: item ? [item] : [],
    theme: 'system',
    background: 'paper',
    layout: 'detailed',
    style,
  });

  const available = width - screenPadding * 2;
  const columns = size === 'small' ? 3 : 2;
  // Rounded down, so fractions of a pixel never push the last card to the next row.
  const cardWidth = Math.floor((available - spacing.md * (columns - 1)) / columns);

  const add = async () => {
    const shown = await pinWidget(size, setupFor(styleId)).catch(() => false);
    if (!shown) snackbar.show('Your home screen didn’t offer to add it. Touch and hold an empty spot, tap Widgets, and find Days Tracker.');
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TopBar leading={{ icon: 'arrow_back', label: 'Back', onPress: () => router.back() }} title="Widget Studio" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
        <AppText tone="secondary">
          {item ? 'A widget for this day alone. ' : ''}Each widget counts the days by itself, even when the app is closed.
        </AppText>

        <SegmentedControl options={SIZES} value={size} onChange={setSize} accessibilityLabel="Widget size" />

        <View style={styles.hero}>
          <ScaledPreview size={size} setup={setupFor(styleId)} width={available} />
        </View>

        <View style={styles.chosen}>
          <View style={styles.nameRow}>
            <AppText variant="title" style={styles.flex}>
              {chosen.name}
            </AppText>
            <TierLabel style={chosen} pro={pro} />
          </View>
          <AppText variant="caption" tone="secondary">
            {chosen.description}
          </AppText>
        </View>

        {locked ? (
          <Card style={styles.locked}>
            <AppText variant="bodyStrong">Part of Days Tracker Pro</AppText>
            <AppText tone="secondary">Look as much as you like. To put it on your home screen, unlock Pro.</AppText>
            <Button label="See Days Tracker Pro" onPress={() => router.push({ pathname: '/pro', params: { from: 'widget' } })} />
          </Card>
        ) : canPin ? (
          <Button label="Add to home screen" icon="add" onPress={() => void add()} />
        ) : (
          <AppText variant="caption" tone="secondary">
            To add it, touch and hold an empty spot on your home screen, tap Widgets, find Days Tracker, then choose {chosen.name} in its set-up.
          </AppText>
        )}

        <SectionHeader title="Designs" />
        <View style={styles.grid} accessibilityRole="radiogroup">
          {designs.map((design) => {
            const selected = design.id === styleId;
            return (
              <Pressable
                key={design.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${design.name}, ${design.tier === 'pro' ? 'Pro' : 'free'}. ${design.description}`}
                onPress={() => setStyleId(design.id)}
                style={[
                  styles.card,
                  { width: cardWidth, borderColor: selected ? accent.strong : colors.border, backgroundColor: colors.surface },
                  selected && styles.cardSelected,
                ]}
              >
                <ScaledPreview size={size} setup={setupFor(design.id)} width={cardWidth - spacing.sm * 2} />
                <View style={styles.nameRow}>
                  <AppText variant="label" numberOfLines={1} style={styles.flex}>
                    {design.name}
                  </AppText>
                  <TierLabel style={design} pro={pro} />
                </View>
              </Pressable>
            );
          })}
        </View>

        <AppText variant="caption" tone="secondary">
          To change a widget that’s already on your home screen, touch and hold it and open its settings. Widgets you added before keep their look until you change it.
        </AppText>
      </ScrollView>
      {snackbar.element}
    </View>
  );
}

function TierLabel({ style, pro }: { style: WidgetStyleInfo; pro: boolean }) {
  const { colors, accent } = useTheme();
  const isPro = style.tier === 'pro';
  return (
    <View style={[styles.tier, { backgroundColor: isPro ? accent.tint : colors.surfaceMuted }]}>
      <AppText variant="caption" style={{ color: isPro ? accent.strong : colors.textSecondary }}>
        {isPro ? (pro ? 'Pro ✓' : 'Pro') : 'Free'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
    gap: spacing.lg,
  },
  hero: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  chosen: {
    gap: spacing.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  locked: {
    gap: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  card: {
    padding: spacing.sm,
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.card,
  },
  cardSelected: {
    borderWidth: 2,
    padding: spacing.sm - 1,
  },
  tier: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.chip,
  },
});
