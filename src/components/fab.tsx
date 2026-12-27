import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import type { IconName } from '@/domain/models';
import { radii, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

interface FabProps {
  icon?: IconName;
  /** The word on the button, e.g. 'Add'. */
  label: string;
  /** When the word needs more context for a screen reader. */
  accessibilityLabel?: string;
  /** False shrinks it to the icon alone, e.g. once the list has scrolled. Defaults to true. */
  extended?: boolean;
  onPress: () => void;
}

const SIZE = 56;
const RESIZE = LinearTransition.duration(180);

/** The floating add button, bottom right: icon and word, in the accent colour. */
export function Fab({ icon = 'add', label, accessibilityLabel, extended = true, onPress }: FabProps) {
  const { colors, accent } = useTheme();
  return (
    <Animated.View layout={RESIZE} style={[styles.fab, { backgroundColor: accent.strong, boxShadow: colors.cardShadow }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        android_ripple={{ color: colors.ripple }}
        onPress={onPress}
        style={[styles.button, extended ? styles.extended : styles.round]}
      >
        <Icon name={icon} color={accent.onStrong} size={24} />
        {extended ? (
          <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(80)}>
            <AppText variant="bodyStrong" style={{ color: accent.onStrong }} maxFontSizeMultiplier={1.3} numberOfLines={1}>
              {label}
            </AppText>
          </Animated.View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

export const FAB_CLEARANCE = 96;

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    borderRadius: radii.row + 2,
    overflow: 'hidden',
  },
  button: {
    minHeight: SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  extended: {
    paddingLeft: spacing.lg,
    paddingRight: spacing.xl,
  },
  round: {
    width: SIZE,
    justifyContent: 'center',
  },
});
