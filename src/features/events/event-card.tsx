import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import type { Category } from '@/domain/models';
import { PageCard, WidePageCard } from '@/features/common/item-card';
import { resolveLook } from '@/features/common/look';
import { radii, spacing, useTheme } from '@/theme';

import type { EventView } from './event-view';

interface EventCardProps {
  view: EventView;
  category?: Category;
  /** The page's width. */
  width: number;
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

/** One countdown or since day on Home: a calendar page in its colour, or with its photo. */
export function EventCard({ view, category, width, onPress, onToggleFavourite, onMore }: EventCardProps) {
  const { colors } = useTheme();
  const { swatch, icon } = useLook(view, category);
  const caption = [category?.name, view.repeatLabel].filter(Boolean).join(' · ');
  return (
    <PageCard
      colours={swatch}
      icon={icon}
      stripLabel={view.stripLabel}
      value={view.value}
      unit={view.unit}
      title={view.event.title}
      caption={caption || null}
      faded={view.isDone}
      photoUri={view.event.coverImageUri}
      accessibilityLabel={view.summary}
      width={width}
      isFavourite={view.event.isFavourite}
      onPress={onPress}
      onToggleFavourite={onToggleFavourite}
      onMore={onMore}
      footer={
        view.isDone ? (
          <View style={[styles.donePill, { backgroundColor: colors.surfaceMuted }]}>
            <Icon name="check" color={colors.textSecondary} size={14} />
            <AppText variant="caption" tone="secondary">
              Done
            </AppText>
          </View>
        ) : null
      }
    />
  );
}

interface FeaturedEventCardProps extends EventCardProps {
  /** Before the date on the strip: 'Next up', 'Today'. */
  kickerText: string;
  progress: number | null;
}

/** The headline countdown at the top of Home: a wide page. */
export function FeaturedEventCard({ view, category, width, kickerText, progress, onPress, onToggleFavourite, onMore }: FeaturedEventCardProps) {
  const { swatch, icon } = useLook(view, category);
  return (
    <WidePageCard
      colours={swatch}
      icon={icon}
      stripLabel={`${kickerText} · ${view.stripLabel}`}
      value={view.value}
      unit={[view.unit, view.repeatLabel?.toLowerCase()].filter(Boolean).join(' · ')}
      title={view.event.title}
      photoUri={view.event.coverImageUri}
      accessibilityLabel={view.summary}
      progress={progress}
      width={width}
      isFavourite={view.event.isFavourite}
      onPress={onPress}
      onToggleFavourite={onToggleFavourite}
      onMore={onMore}
    />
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
    marginTop: spacing.xs,
  },
});
