import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconBadge } from '@/components/icon-badge';
import { PillButton } from '@/components/pill-button';
import { ProgressBar } from '@/components/progress-bar';
import type { Category } from '@/domain/models';
import { cardStyles, ItemCard } from '@/features/common/item-card';
import { resolveLook } from '@/features/common/look';
import { spacing, useTheme } from '@/theme';

import type { ActivityView } from './activity-view';

interface ActivityCardProps {
  view: ActivityView;
  category?: Category;
  /** Leave out the handlers for a non-interactive card (e.g. examples). */
  onPress?: () => void;
  onLog?: () => void;
  onToggleFavourite?: () => void;
  onMore?: () => void;
}

/** One activity on Home: days since it was last done, with a quick Log button. */
export function ActivityCard({ view, category, onPress, onLog, onToggleFavourite, onMore }: ActivityCardProps) {
  const { colors, palette } = useTheme();
  const { activity } = view;
  const look = resolveLook(activity, 'activity', category);
  const swatch = palette[look.colour];
  const neverDone = view.stats.daysSince === null;

  return (
    <ItemCard
      tint={swatch.tint}
      leading={<IconBadge icon={look.icon} colour={look.colour} />}
      title={activity.title}
      caption={category ? `${view.typeLabel} · ${category.name}` : view.typeLabel}
      accessibilityLabel={view.summary}
      isFavourite={activity.isFavourite}
      onPress={onPress}
      onToggleFavourite={onToggleFavourite}
      onMore={onMore}
      extraActions={onLog ? [{ name: 'log', label: `Log ${activity.title}`, onAction: onLog }] : undefined}
    >
      <View style={cardStyles.bottom}>
        <View style={cardStyles.count}>
          <AppText variant="counterMedium" style={{ color: neverDone ? colors.textSecondary : swatch.ink }}>
            {view.value}
          </AppText>
          {view.unit ? (
            <AppText variant="label" tone="secondary">
              {view.unit}
            </AppText>
          ) : null}
        </View>
        {onLog ? (
          // Screen readers get Log as an action on the card.
          <View importantForAccessibility="no-hide-descendants" style={styles.log}>
            <PillButton label="Log" icon="add" background={colors.surface} onPress={onLog} />
          </View>
        ) : null}
      </View>
      {view.targetProgress ? <ProgressBar value={view.targetProgress} color={swatch.ink} trackColor={swatch.accent} /> : null}
      <View style={styles.meta}>
        <AppText variant="caption" tone="secondary" numberOfLines={1} style={styles.last}>
          {view.lastLine}
        </AppText>
        {view.due ? (
          <AppText variant="caption" tone={view.due.kind === 'overdue' ? 'danger' : 'secondary'} numberOfLines={1}>
            {view.due.text}
          </AppText>
        ) : view.targetText ? (
          // Not logged yet, so nothing is due: show the target itself.
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {view.targetText}
          </AppText>
        ) : null}
      </View>
    </ItemCard>
  );
}

const styles = StyleSheet.create({
  log: {
    paddingBottom: 4,
  },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: -spacing.xs,
  },
  last: {
    flexShrink: 1,
  },
});
