import { StyleSheet } from 'react-native';

import type { IconName } from '@/domain/models';
import { radii, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';
import { PressableScale } from './pressable-scale';

interface PillButtonProps {
  label: string;
  icon?: IconName;
  onPress: () => void;
  onLongPress?: () => void;
  /** Defaults to the muted surface; use the card surface on coloured cards. */
  background?: string;
  accessibilityLabel?: string;
}

/** A small rounded secondary action, e.g. 'Back to today'. */
export function PillButton({ label, icon, onPress, onLongPress, background, accessibilityLabel }: PillButtonProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.95}
      style={[styles.pill, { backgroundColor: background ?? colors.surfaceMuted }]}
    >
      {icon ? <Icon name={icon} color={colors.text} size={18} /> : null}
      <AppText variant="label">{label}</AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.chip,
    overflow: 'hidden',
  },
});
