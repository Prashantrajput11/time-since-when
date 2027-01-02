import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

/** Night sky's stars: left and top in % of the screen, size in dp, brightness. Most sit high up, where the sky is darkest. */
const STARS: readonly (readonly [left: number, top: number, size: number, opacity: number])[] = [
  [7, 3, 2, 0.75],
  [18, 9, 1.5, 0.5],
  [31, 4.5, 2.5, 0.85],
  [44, 12, 1.5, 0.45],
  [57, 6, 2, 0.7],
  [69, 2.5, 1.5, 0.55],
  [82, 8, 2.5, 0.8],
  [93, 14, 1.5, 0.5],
  [12, 19, 2, 0.6],
  [26, 25, 1.5, 0.4],
  [39, 21, 2, 0.55],
  [63, 17, 1.5, 0.45],
  [76, 23, 2, 0.6],
  [88, 29, 1.5, 0.4],
  [4, 33, 1.5, 0.45],
  [51, 31, 2, 0.5],
  [20, 41, 1.5, 0.35],
  [70, 38, 1.5, 0.35],
  [35, 48, 1.5, 0.3],
  [91, 46, 2, 0.35],
  [9, 57, 1.5, 0.25],
  [58, 55, 1.5, 0.25],
];

const STAR_STYLES = STARS.map(([left, top, size, opacity]) => ({
  left: `${left}%` as const,
  top: `${top}%` as const,
  width: size,
  height: size,
  borderRadius: size / 2,
  opacity,
}));

/**
 * The background of every screen: the theme's desk colour and, in the Pro
 * themes, its gradient (and Night sky's stars). Use it in place of a View
 * filled with `colors.background` at the root of a screen.
 */
export function Backdrop({ style, children, ...props }: ViewProps) {
  const { colors, stars } = useTheme();
  return (
    <View {...props} style={[{ backgroundColor: colors.background, backgroundImage: colors.backdrop }, style]}>
      {stars ? (
        <View style={styles.sky} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {STAR_STYLES.map((star, i) => (
            <View key={i} style={[styles.star, star]} />
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: {
    ...StyleSheet.absoluteFill,
    pointerEvents: 'none',
  },
  star: {
    position: 'absolute',
    backgroundColor: '#F4F2FF',
  },
});
