import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconButton } from '@/components/icon-button';
import { radii, spacing, useTheme } from '@/theme';

/** A card button that screen readers also get as a named action on the card. */
export interface CardAction {
  name: string;
  label: string;
  onAction: () => void;
}

interface CardHandlers {
  isFavourite: boolean;
  /** Leave out the handlers for a non-interactive card (e.g. examples). */
  onPress?: () => void;
  onToggleFavourite?: () => void;
  onMore?: () => void;
  /** Besides favourite and more, e.g. Log. */
  extraActions?: readonly CardAction[];
}

const favouriteLabel = (isFavourite: boolean) => (isFavourite ? 'Remove from favourites' : 'Add to favourites');

/** The card's own label and its actions, for screen readers. */
export function cardAccessibility(label: string, handlers: CardHandlers) {
  const actions: CardAction[] = [
    ...(handlers.extraActions ?? []),
    ...(handlers.onToggleFavourite
      ? [{ name: 'favourite', label: favouriteLabel(handlers.isFavourite), onAction: handlers.onToggleFavourite }]
      : []),
    ...(handlers.onMore ? [{ name: 'more', label: 'More options', onAction: handlers.onMore }] : []),
  ];
  return {
    accessibilityRole: handlers.onPress ? ('button' as const) : undefined,
    accessibilityLabel: `${label}${handlers.isFavourite ? ', favourite' : ''}`,
    accessibilityActions: actions.map(({ name, label: actionLabel }) => ({ name, label: actionLabel })),
    onAccessibilityAction: (event: AccessibilityActionEvent) =>
      actions.find((action) => action.name === event.nativeEvent.actionName)?.onAction(),
  };
}

/** Favourite and ⋮ buttons. Hidden from screen readers, which get them as card actions. */
export function CardActions({ isFavourite, onToggleFavourite, onMore }: Pick<CardHandlers, 'isFavourite' | 'onToggleFavourite' | 'onMore'>) {
  const { colors, accent } = useTheme();
  return (
    <View style={styles.actions} importantForAccessibility="no-hide-descendants">
      {onToggleFavourite ? (
        <IconButton
          icon="favorite"
          label={favouriteLabel(isFavourite)}
          selected={isFavourite}
          size={40}
          color={isFavourite ? accent.strong : colors.textSecondary}
          background={isFavourite ? colors.surface : undefined}
          onPress={onToggleFavourite}
        />
      ) : null}
      {onMore ? <IconButton icon="more_vert" label="More options" size={40} color={colors.textSecondary} onPress={onMore} /> : null}
    </View>
  );
}

interface ItemCardProps extends CardHandlers {
  /** The card's soft background: the item's colour. */
  tint: string;
  /** Icon badge or photo thumbnail. */
  leading: ReactNode;
  title: string;
  /** Under the title: 'Countdown · Travel'. */
  caption: string;
  /** What a screen reader says for the whole card. */
  accessibilityLabel: string;
  /** The counter and anything under it. */
  children: ReactNode;
}

/** One item on Home: soft colour, title row with actions, then the counter. */
export function ItemCard({ tint, leading, title, caption, accessibilityLabel, children, ...handlers }: ItemCardProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      {...cardAccessibility(accessibilityLabel, handlers)}
      disabled={!handlers.onPress}
      onPress={handlers.onPress}
      android_ripple={{ color: colors.ripple }}
      style={[styles.card, { backgroundColor: tint }]}
    >
      <View style={styles.top}>
        {leading}
        <View style={styles.titles}>
          <AppText variant="title" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {caption}
          </AppText>
        </View>
        <CardActions isFavourite={handlers.isFavourite} onToggleFavourite={handlers.onToggleFavourite} onMore={handlers.onMore} />
      </View>
      {children}
    </Pressable>
  );
}

export const cardStyles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  /** Counter on the left, something on the right. */
  bottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  /** Big number with its unit beside it. */
  count: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    flexShrink: 1,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
});

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
  },
  top: cardStyles.top,
  titles: cardStyles.titles,
  actions: {
    flexDirection: 'row',
    marginRight: -spacing.sm,
  },
});
