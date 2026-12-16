import { StyleSheet, Text, type TextProps } from 'react-native';

import { fonts, typography, useTheme, type TextVariant } from '@/theme';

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
 * Italic serif in the accent colour, inside another AppText:
 * `<AppText variant="display">December <Em>11</Em></AppText>`.
 */
export function Em({ children }: { children: TextProps['children'] }) {
  const { accent } = useTheme();
  return <Text style={{ fontFamily: fonts.displayItalic, color: accent.strong }}>{children}</Text>;
}

const styles = StyleSheet.create({
  text: {
    // Text clips to its measured box by default, and the serif italic leans
    // out of it: the last digit of a counter lost its right edge on Android.
    overflow: 'visible',
  },
});
