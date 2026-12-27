import { Image } from 'expo-image';
import { Fragment, useState, type ReactNode } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CelebrationBurst } from '@/components/celebration-burst';
import { Icon } from '@/components/icon';
import { PillButton } from '@/components/pill-button';
import { SectionHeader } from '@/components/section-header';
import { TopBar } from '@/components/top-bar';
import type { IconName } from '@/domain/models';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { BIG_PAGE_RING_OVERHANG, PageCounter, PageRings, PageStrip, pageSurface, type PageColours } from './item-card';

interface DetailPageProps {
  colours: PageColours;
  icon: IconName;
  /** On the strip: 'Countdown · Travel'. */
  kicker: string;
  title: string;
  coverUri?: string | null;
  /** The counter and what goes under it. */
  children: ReactNode;
  /** Where the page ends, for the top bar to turn solid past it. */
  onLayout?: (event: LayoutChangeEvent) => void;
}

/** The top of a detail screen: one big calendar page, with the photo above the number. */
export function DetailPage({ colours, icon, kicker, title, coverUri, children, onLayout }: DetailPageProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.pageWrap} onLayout={onLayout}>
      <View style={[styles.page, pageSurface(colors)]}>
        <PageStrip big colours={colours} icon={icon} label={kicker} />
        {coverUri ? <Image source={{ uri: coverUri }} style={styles.cover} contentFit="cover" accessible={false} /> : null}
        <View style={styles.pageBody}>
          <AppText variant="heading" accessibilityRole="header" style={styles.pageTitle}>
            {title}
          </AppText>
          {children}
        </View>
      </View>
      <PageRings big />
    </View>
  );
}

/** How wide the big page's counter can be, with a little spare so Android never cuts it with '…'. */
export function useDetailCounterWidth() {
  const { width } = useWindowDimensions();
  return width - 2 * screenPadding - 2 * spacing.lg - spacing.sm;
}

/** Tracks whether a detail screen has scrolled past its big page: give `onScroll` to the list and `onPageLayout` to the page. */
export function useScrolledPastPage() {
  const [pageEnd, setPageEnd] = useState<number | null>(null);
  const [past, setPast] = useState(false);
  return {
    past,
    onPageLayout: (event: LayoutChangeEvent) => {
      const { y, height } = event.nativeEvent.layout;
      setPageEnd(y + height);
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pageEnd === null) return;
      // Once the page's title has gone under the bar.
      const now = event.nativeEvent.contentOffset.y > pageEnd * 0.45;
      if (now !== past) setPast(now);
    },
  };
}

/**
 * The big counter, centred: huge for numbers, smaller for words like 'Today'
 * and 'Not yet', with its unit under it. `celebrate` gives it a burst of
 * shapes in those colours.
 */
export function DetailCounter({
  value,
  unit,
  faded,
  celebrate,
}: {
  value: string;
  unit: string;
  faded?: boolean;
  celebrate?: readonly string[] | null;
}) {
  const { colors } = useTheme();
  const width = useDetailCounterWidth();
  const isNumber = /^[\d.,\s\u00a0\u202f]+$/.test(value);
  return (
    <View style={styles.counter}>
      <PageCounter
        value={value}
        variant={isNumber ? 'counterHero' : 'counter'}
        width={width}
        style={{ color: faded ? colors.textSecondary : colors.text }}
      />
      {unit ? (
        <AppText variant="heading" tone="secondary" style={styles.unit}>
          {unit}
        </AppText>
      ) : null}
      {/* After the number, so the pieces fly over it rather than behind. */}
      {celebrate ? <CelebrationBurst colours={celebrate} /> : null}
    </View>
  );
}

export interface DetailTile {
  value: string;
  /** Under the value: 'days', 'times logged'. */
  label: string;
  /** Under the label, smaller: 'in 5 days'. */
  detail?: string;
  /** Words, like 'Every 4 weeks', in body type rather than the numbers font. */
  words?: boolean;
  /** For screen readers when the value is short-hand: '3 weeks, 5 days'. */
  accessibilityLabel?: string;
}

const TILE_GAP = spacing.sm + 2;

/** Small cards side by side: the breakdown and stats on detail screens. Wraps to two columns past three. */
export function DetailTiles({ tiles }: { tiles: readonly DetailTile[] }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const columns = tiles.length > 3 ? 2 : tiles.length;
  const full = width - 2 * screenPadding;
  const tileWidth = Math.floor((full - TILE_GAP * (columns - 1)) / columns);
  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => (
        <View
          key={tile.label}
          accessible
          accessibilityLabel={tile.accessibilityLabel ?? [tile.value, tile.label, tile.detail].filter(Boolean).join(', ')}
          style={[styles.tile, pageSurface(colors), { width: tileWidth }]}
        >
          {tile.words ? (
            // As tall as a number, with the words at its foot, so labels line up.
            <View style={styles.tileWords}>
              <AppText variant="bodyStrong" numberOfLines={2}>
                {tile.value}
              </AppText>
            </View>
          ) : (
            <PageCounter value={tile.value} variant="counterSmall" width={tileWidth - 2 * spacing.md} />
          )}
          <AppText variant="caption" tone="secondary" numberOfLines={2}>
            {tile.label}
          </AppText>
          {tile.detail ? (
            <AppText variant="caption" numberOfLines={1}>
              {tile.detail}
            </AppText>
          ) : null}
        </View>
      ))}
    </View>
  );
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
    paddingTop: spacing.sm,
    gap: spacing.xl,
  },
  /** The counter, date and progress inside the big page. */
  counterBlock: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  date: {
    textAlign: 'center',
  },
  progress: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  progressText: {
    textAlign: 'center',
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
  pageWrap: {
    paddingTop: BIG_PAGE_RING_OVERHANG,
  },
  page: {
    borderRadius: radii.page + 4,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cover: {
    width: '100%',
    aspectRatio: 1.6,
  },
  pageBody: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  pageTitle: {
    fontSize: 30,
    lineHeight: 36,
    textAlign: 'center',
  },
  counter: {
    alignItems: 'center',
  },
  unit: {
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
  section: {
    gap: spacing.md,
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: TILE_GAP,
  },
  tile: {
    borderRadius: radii.row,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: 2,
  },
  tileWords: {
    minHeight: 34,
    justifyContent: 'flex-end',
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
