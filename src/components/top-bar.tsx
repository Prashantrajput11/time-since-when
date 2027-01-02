import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/domain/models';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

interface TopBarProps {
  leading: { icon: IconName; label: string; onPress: () => void };
  title?: string;
  /** Buttons on the right. */
  actions?: ReactNode;
  /** Floats over a photo or coloured hero: no background, round button backgrounds. */
  overlay?: boolean;
  /**
   * For screens whose own heading says the title, like detail screens: false
   * hides it until the heading scrolls away, then the bar turns solid and shows it.
   */
  scrolled?: boolean;
}

/** The bar at the top of secondary screens (detail, create, edit). */
export function TopBar({ leading, title, actions, overlay, scrolled }: TopBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const solid = scrolled === true;
  const titleShown = scrolled !== false;
  // Clear until solid, so a Pro theme's gradient carries on behind it. The bar
  // always sits at the top of a screen's Backdrop, never over content.
  return (
    <View
      style={[
        styles.bar,
        { paddingTop: insets.top + spacing.sm },
        overlay
          ? styles.overlay
          : { backgroundColor: solid ? colors.surface : 'transparent', borderBottomColor: solid ? colors.border : 'transparent' },
      ]}
    >
      <IconButton
        icon={leading.icon}
        label={leading.label}
        onPress={leading.onPress}
        background={overlay ? colors.surface : undefined}
      />
      <View style={styles.title}>
        {title && titleShown ? (
          <Animated.View entering={scrolled === undefined ? undefined : FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
            <AppText variant="title" numberOfLines={1} accessibilityRole="header">
              {title}
            </AppText>
          </Animated.View>
        ) : null}
      </View>
      <View style={styles.actions}>{actions}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  title: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
