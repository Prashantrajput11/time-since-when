import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { IconBadge } from '@/components/icon-badge';
import { ProgressBar } from '@/components/progress-bar';
import type { Category } from '@/domain/models';
import { CardActions, cardAccessibility, cardStyles, ItemCard } from '@/features/common/item-card';
import { resolveLook } from '@/features/common/look';
import { radii, spacing, useTheme } from '@/theme';

import type { EventView } from './event-view';

interface EventCardProps {
  view: EventView;
  category?: Category;
  /** Leave out the handlers for a non-interactive card (e.g. examples). */
  onPress?: () => void;
  onToggleFavourite?: () => void;
  onMore?: () => void;
}

function useLook(view: EventView, category?: Category) {
  const { palette } = useTheme();
  const look = resolveLook(view.event, view.event.type, category);
  return { ...look, swatch: palette[look.colour] };
}

function kicker(view: EventView, category?: Category) {
  return category ? `${view.typeLabel} · ${category.name}` : view.typeLabel;
}

/** One countdown or since day on Home: soft colour, big italic number. */
export function EventCard({ view, category, onPress, onToggleFavourite, onMore }: EventCardProps) {
  const { colors } = useTheme();
  const look = useLook(view, category);
  return (
    <ItemCard
      tint={look.swatch.tint}
      leading={
        view.event.coverImageUri ? (
          <Image source={{ uri: view.event.coverImageUri }} style={cardStyles.thumb} contentFit="cover" accessible={false} />
        ) : (
          <IconBadge icon={look.icon} colour={look.colour} />
        )
      }
      title={view.event.title}
      caption={kicker(view, category)}
      accessibilityLabel={view.summary}
      isFavourite={view.event.isFavourite}
      onPress={onPress}
      onToggleFavourite={onToggleFavourite}
      onMore={onMore}
    >
      <View style={cardStyles.bottom}>
        <View style={cardStyles.count}>
          <AppText variant="counterMedium" style={{ color: view.isDone ? colors.textSecondary : look.swatch.ink }}>
            {view.value}
          </AppText>
          {view.unit ? (
            <AppText variant="label" tone="secondary">
              {view.unit}
            </AppText>
          ) : null}
          {view.isDone ? (
            <View style={[styles.donePill, { backgroundColor: colors.surface }]}>
              <Icon name="check" color={colors.textSecondary} size={14} />
              <AppText variant="caption" tone="secondary">
                Done
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="caption" tone="secondary" numberOfLines={2} style={styles.date}>
          {view.dateLine}
        </AppText>
      </View>
    </ItemCard>
  );
}

interface FeaturedEventCardProps extends EventCardProps {
  kickerText: string;
  progress: number | null;
}

/** The headline countdown at the top of Home. */
export function FeaturedEventCard(props: FeaturedEventCardProps) {
  const { view, category, onPress, kickerText, progress } = props;
  const { colors } = useTheme();
  const { swatch, icon } = useLook(view, category);
  const handlers = {
    isFavourite: view.event.isFavourite,
    onPress,
    onToggleFavourite: props.onToggleFavourite,
    onMore: props.onMore,
  };
  return (
    <Pressable
      {...cardAccessibility(view.summary, handlers)}
      disabled={!onPress}
      onPress={onPress}
      android_ripple={{ color: colors.ripple }}
      style={[styles.featured, { backgroundColor: swatch.tint }]}
    >
      {view.event.coverImageUri ? (
        <Image source={{ uri: view.event.coverImageUri }} style={styles.cover} contentFit="cover" accessible={false} />
      ) : null}
      <View style={styles.featuredBody}>
        <View style={cardStyles.top}>
          <View style={[styles.iconCircle, { backgroundColor: colors.surface }]}>
            <Icon name={icon} color={swatch.ink} size={22} />
          </View>
          <AppText variant="kicker" tone="secondary" style={cardStyles.titles} numberOfLines={1}>
            {kickerText}
          </AppText>
          <CardActions {...handlers} />
        </View>
        <AppText variant="heading" numberOfLines={2}>
          {view.event.title}
        </AppText>
        <View style={cardStyles.count}>
          <AppText variant="counter" style={{ color: swatch.ink }}>
            {view.value}
          </AppText>
          {view.unit ? (
            <AppText variant="bodyStrong" tone="secondary">
              {view.unit}
            </AppText>
          ) : null}
        </View>
        <AppText variant="label" tone="secondary">
          {view.dateLine}
        </AppText>
        {progress !== null ? (
          <View style={styles.progress}>
            <ProgressBar value={progress} color={swatch.ink} trackColor={swatch.accent} />
            <AppText variant="caption" tone="secondary">
              {`${Math.round(progress * 100)}% of the wait is behind you`}
            </AppText>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  donePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.chip,
    alignSelf: 'center',
  },
  date: {
    textAlign: 'right',
    flexShrink: 1,
    paddingBottom: 6,
  },
  featured: {
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  cover: {
    width: '100%',
    aspectRatio: 2.2,
  },
  featuredBody: {
    padding: spacing.xl,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progress: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
