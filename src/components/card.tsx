import { StyleSheet, View, type ViewProps } from 'react-native';

import { radii, spacing, useTheme } from '@/theme';

interface CardProps extends ViewProps {
  /** Background colour; defaults to the card surface. */
  tint?: string;
  /** No inner padding, for lists whose rows pad themselves. */
  flush?: boolean;
}

export function Card({ tint, flush, style, ...props }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      {...props}
      style={[
        styles.card,
        !flush && styles.padded,
        {
          backgroundColor: tint ?? colors.surface,
          borderColor: tint ? 'transparent' : colors.border,
          boxShadow: tint ? undefined : colors.cardShadow,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  padded: {
    padding: spacing.xl,
    gap: spacing.md,
  },
});
