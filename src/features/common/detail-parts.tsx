import { Image } from 'expo-image';
import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import { TopBar } from '@/components/top-bar';
import type { IconName, PaletteKey } from '@/domain/models';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

/** The coloured (or photo) block at the top of a detail screen, under the floating top bar. */
export function DetailHero({ icon, colour, coverUri }: { icon: IconName; colour: PaletteKey; coverUri?: string | null }) {
  const insets = useSafeAreaInsets();
  const { colors, palette } = useTheme();
  const swatch = palette[colour];
  return (
    <View style={[styles.hero, { backgroundColor: swatch.tint, height: insets.top + 240 }]}>
      {coverUri ? (
        <Image source={{ uri: coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      ) : (
        <View style={[styles.heroIcon, { backgroundColor: colors.surface }]}>
          <Icon name={icon} color={swatch.ink} size={44} />
        </View>
      )}
    </View>
  );
}

/**
 * The big counter: huge for numbers, smaller for words like 'Today', whose
 * descenders need more room below than the number style leaves.
 */
export function heroCounter(value: string): { variant: 'counterHero' | 'counter'; style?: TextStyle } {
  return /^[\d.,\s]+$/.test(value) ? { variant: 'counterHero' } : { variant: 'counter', style: detailStyles.wordCounter };
}

/** 'Label ········ value' rows in a card. */
export function DetailRows({ rows }: { rows: readonly [label: string, value: string][] }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.rows}>
      {rows.map(([label, value], i) => (
        <Fragment key={label}>
          {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
          <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
            <AppText tone="secondary" style={styles.rowLabel}>
              {label}
            </AppText>
            <AppText variant="bodyStrong" style={styles.rowValue}>
              {value}
            </AppText>
          </View>
        </Fragment>
      ))}
    </Card>
  );
}

/** A titled group on a detail screen. */
export function DetailSection({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} count={count} />
      {children}
    </View>
  );
}

/** When the item can't be loaded or no longer exists. */
export function DetailMissing({ error, onBack, onHome }: { error?: Error; onBack: () => void; onHome: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <TopBar leading={{ icon: 'arrow_back', label: 'Back', onPress: onBack }} />
      <View style={styles.missing}>
        <AppText variant="heading">{error ? 'This couldn’t be loaded' : 'This isn’t here any more'}</AppText>
        <AppText tone="secondary">{error ? error.message : 'It may have been deleted.'}</AppText>
        <Button label="Back to Home" onPress={onHome} />
      </View>
    </View>
  );
}

/** At the top of an archived item's screen: what archiving did, and the way back. */
export function ArchivedBanner({ onRestore }: { onRestore: () => void }) {
  const { colors } = useTheme();
  return (
    <Card tint={colors.surfaceMuted} style={styles.banner}>
      <View style={styles.bannerText}>
        <Icon name="inventory_2" color={colors.textSecondary} size={22} />
        <View style={styles.bannerWords}>
          <AppText variant="title">Archived</AppText>
          <AppText variant="caption" tone="secondary">
            Hidden from Home, search and the calendar.
          </AppText>
        </View>
      </View>
      <PillButton icon="unarchive" label="Restore" background={colors.surface} onPress={onRestore} />
    </Card>
  );
}

export const detailStyles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.xl,
    gap: spacing.xl,
  },
  titleBlock: {
    gap: spacing.xs,
  },
  counterBlock: {
    gap: spacing.xs,
  },
  count: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: spacing.md,
  },
  unit: {
    flexShrink: 1,
  },
  wordCounter: {
    lineHeight: 86,
  },
  progress: {
    gap: spacing.sm,
  },
});

const styles = StyleSheet.create({
  banner: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  bannerText: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  bannerWords: {
    flex: 1,
    gap: 2,
  },
  screen: detailStyles.screen,
  missing: {
    padding: screenPadding,
    gap: spacing.md,
  },
  hero: {
    justifyContent: 'flex-end',
    borderBottomLeftRadius: radii.card + 8,
    borderBottomRightRadius: radii.card + 8,
    overflow: 'hidden',
    padding: screenPadding,
  },
  heroIcon: {
    width: 88,
    height: 88,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: spacing.md,
  },
  rows: {
    paddingVertical: spacing.sm,
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowLabel: {
    flexShrink: 0,
  },
  rowValue: {
    flex: 1,
    textAlign: 'right',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
