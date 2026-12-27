import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PillButton } from '@/components/pill-button';
import type { Category } from '@/domain/models';
import { PageCard } from '@/features/common/item-card';
import { resolveLook } from '@/features/common/look';
import { spacing, useTheme } from '@/theme';

import type { ActivityView } from './activity-view';

interface ActivityCardProps {
  view: ActivityView;
  category?: Category;
  /** The page's width. */
  width: number;
  /** Leave out the handlers for a non-interactive card (e.g. examples). */
  onPress?: () => void;
  /** One tap on Log: logs today. */
  onLog?: () => void;
  /** A long press on Log: the sheet, for a note or another day. */
  onLogWithDetails?: () => void;
  onToggleFavourite?: () => void;
  onMore?: () => void;
}

/** How long Log shows its tick after a tap. */
const TICK_MS = 1800;

/**
 * One activity on Home: a page with days since it was last done, and a quick
 * Log button. The strip says when it's due; the detail screen has the bar.
 */
export function ActivityCard({
  view,
  category,
  width,
  onPress,
  onLog,
  onLogWithDetails,
  onToggleFavourite,
  onMore,
}: ActivityCardProps) {
  const { colors, palette } = useTheme();
  const { activity } = view;
  const look = resolveLook(activity, 'activity', category);
  const swatch = palette[look.colour];
  const overdue = view.due?.kind === 'overdue';
  const [justLogged, setJustLogged] = useState(false);
  useEffect(() => {
    if (!justLogged) return;
    const timer = setTimeout(() => setJustLogged(false), TICK_MS);
    return () => clearTimeout(timer);
  }, [justLogged]);
  const log = onLog
    ? () => {
        setJustLogged(true);
        onLog();
      }
    : undefined;

  return (
    <PageCard
      colours={overdue ? { strip: colors.danger, onStrip: colors.onDanger } : swatch}
      icon={look.icon}
      stripLabel={view.stripLabel}
      value={view.value}
      unit={view.unit}
      title={activity.title}
      caption={category?.name ?? null}
      faded={view.stats.daysSince === null}
      accessibilityLabel={view.summary}
      width={width}
      isFavourite={activity.isFavourite}
      onPress={onPress}
      onToggleFavourite={onToggleFavourite}
      onMore={onMore}
      extraActions={
        log
          ? [
              { name: 'log', label: `Log ${activity.title} today`, onAction: log },
              ...(onLogWithDetails ? [{ name: 'logDetails', label: 'Log with a note or another day', onAction: onLogWithDetails }] : []),
            ]
          : undefined
      }
      footer={
        log ? (
          // Screen readers get Log as an action on the page.
          <View importantForAccessibility="no-hide-descendants" style={styles.log}>
            <PillButton
              label={justLogged ? 'Logged' : 'Log'}
              icon={justLogged ? 'check' : 'add'}
              background={swatch.tint}
              onPress={log}
              onLongPress={onLogWithDetails}
            />
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  log: {
    marginTop: spacing.sm,
  },
});
