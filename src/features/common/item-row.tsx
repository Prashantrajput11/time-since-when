import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconBadge } from '@/components/icon-badge';
import type { Category } from '@/domain/models';
import type { HomeItem } from '@/features/home/home-list';
import { radii, spacing, useTheme } from '@/theme';

import { resolveLook, type Look } from './look';

interface ItemRowProps {
  look: Look;
  title: string;
  /** Under the title: 'Countdown · Travel'. */
  caption: string;
  /** On the right: a count, or a button. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** What a screen reader says for the row. */
  accessibilityLabel: string;
}

/** A compact one-line item, for search results, the archive and the calendar. */
export function ItemRow({ look, title, caption, trailing, onPress, accessibilityLabel }: ItemRowProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.surface, boxShadow: colors.cardShadow, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={accessibilityLabel}
        android_ripple={{ color: colors.ripple }}
        disabled={!onPress}
        onPress={onPress}
        style={styles.main}
      >
        <IconBadge icon={look.icon} colour={look.colour} size={40} />
        <View style={styles.titles}>
          <AppText variant="title" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={2}>
            {caption}
          </AppText>
        </View>
      </Pressable>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

/** Where an item's detail screen is. */
export function itemHref(item: { kind: 'event' | 'activity'; id: string }) {
  return item.kind === 'event'
    ? ({ pathname: '/event/[id]', params: { id: item.id } } as const)
    : ({ pathname: '/activity/[id]', params: { id: item.id } } as const);
}

/** 'Countdown · Travel'. */
export function itemCaption(typeLabel: string, category?: Category) {
  return category ? `${typeLabel} · ${category.name}` : typeLabel;
}

/** A countdown, since day or activity as a row, with its counter on the right. */
export function HomeItemRow({ item, category, onPress, trailing }: { item: HomeItem; category?: Category; onPress?: () => void; trailing?: ReactNode }) {
  const { palette, colors } = useTheme();
  const source = item.kind === 'event' ? item.view.event : item.view.activity;
  const look = resolveLook(source, item.itemKind, category);
  const { value, unit, typeLabel, summary } = item.view;
  const faded = item.kind === 'event' && item.view.isDone;
  return (
    <ItemRow
      look={look}
      title={item.title}
      caption={itemCaption(typeLabel, category)}
      onPress={onPress}
      accessibilityLabel={summary}
      trailing={
        trailing ?? (
          <View style={styles.count} importantForAccessibility="no-hide-descendants">
            <AppText variant="counterSmall" style={{ color: faded ? colors.textSecondary : palette[look.colour].ink }} numberOfLines={1}>
              {value}
            </AppText>
            {unit ? (
              <AppText variant="caption" tone="secondary" numberOfLines={1}>
                {unit}
              </AppText>
            ) : null}
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.row,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingRight: spacing.md,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    minHeight: 64,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  trailing: {
    alignItems: 'flex-end',
  },
  count: {
    alignItems: 'flex-end',
    maxWidth: 120,
  },
});
