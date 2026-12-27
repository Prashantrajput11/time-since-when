import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import type { IconName } from '@/domain/models';
import { radii, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** primary: filled with the accent. secondary: muted fill. */
  variant?: 'primary' | 'secondary';
  icon?: IconName;
  disabled?: boolean;
  /** Shows a spinner and ignores presses. */
  busy?: boolean;
  /** When the visible label needs context, e.g. 'Log Haircut' for 'Log it'. */
  accessibilityLabel?: string;
}

export function Button({ label, onPress, variant = 'primary', icon, disabled, busy, accessibilityLabel }: ButtonProps) {
  const { colors, accent } = useTheme();
  const primary = variant === 'primary';
  const foreground = primary ? accent.onStrong : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || busy, busy }}
      android_ripple={{ color: colors.ripple }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor: primary ? accent.strong : colors.surfaceMuted, opacity: disabled ? 0.45 : 1 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={foreground} size={20} /> : null}
          <AppText variant="bodyStrong" style={{ color: foreground }}>
            {label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.row,
    overflow: 'hidden',
  },
});
