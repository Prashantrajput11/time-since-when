import { Pressable, StyleSheet } from 'react-native';

import type { IconName } from '@/domain/models';
import { radii, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

interface PillButtonProps {
  label: string;
  icon?: IconName;
  onPress: () => void;
  /** Defaults to the muted surface; use the card surface on coloured cards. */
  background?: string;
  accessibilityLabel?: string;
}

/** A small rounded secondary action, e.g. 'Back to today'. */
export function PillButton({ label, icon, onPress, background, accessibilityLabel }: PillButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={[styles.pill, { backgroundColor: background ?? colors.surfaceMuted }]}
    >
      {icon ? <Icon name={icon} color={colors.text} size={18} /> : null}
      <AppText variant="label">{label}</AppText>
    </Pressable>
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
