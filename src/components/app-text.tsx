import { StyleSheet, Text, type TextProps } from 'react-native';

import { typography, useTheme, type TextVariant } from '@/theme';

type Tone = 'default' | 'secondary' | 'tertiary' | 'accent' | 'onAccent' | 'inverse' | 'danger';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: Tone;
}

export function AppText({ variant = 'body', tone = 'default', style, ...props }: AppTextProps) {
  const { colors, accent } = useTheme();
  const { style: variantStyle, maxFontSizeMultiplier } = typography[variant];
  const color = {
    default: colors.text,
    secondary: colors.textSecondary,
    tertiary: colors.textTertiary,
    accent: accent.strong,
    onAccent: accent.onStrong,
    inverse: colors.onInverse,
    danger: colors.danger,
  }[tone];
  return <Text maxFontSizeMultiplier={maxFontSizeMultiplier} {...props} style={[styles.text, variantStyle, { color }, style]} />;
}

/**
 * The accent colour, inside another AppText, in its font:
 * `<AppText variant="display">December <Em>11</Em></AppText>`.
 */
export function Em({ children }: { children: TextProps['children'] }) {
  const { accent } = useTheme();
  return <Text style={{ color: accent.strong }}>{children}</Text>;
}

const styles = StyleSheet.create({
  text: {
    // Text clips to its measured box by default, and big numbers with tight
    // line heights can reach past it on Android.
    overflow: 'visible',
  },
});
