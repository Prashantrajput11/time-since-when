import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { screenPadding, spacing } from '@/theme';

import { AppText } from './app-text';
import { Backdrop } from './backdrop';

interface ScreenProps {
  /** A small line above the title, e.g. the weekday. */
  kicker?: string;
  /** Text, or text with an `<Em>` highlight. */
  title: ReactNode;
  /** What a screen reader says for the title, when it isn't plain text. */
  titleLabel?: string;
  subtitle?: string;
  /** Shown at the top right, level with the kicker, e.g. month arrows. */
  headerAccessory?: ReactNode;
  children: ReactNode;
}

/** A tab screen: kicker, large title, scrolling content. */
export function Screen({ kicker, title, titleLabel, subtitle, headerAccessory, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <Backdrop style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xl }]} keyboardShouldPersistTaps="handled">
        <ScreenHeader kicker={kicker} title={title} titleLabel={titleLabel} subtitle={subtitle} headerAccessory={headerAccessory} />
        {children}
      </ScrollView>
    </Backdrop>
  );
}

/** The kicker, big title and optional accessory, for screens that scroll a list themselves. */
export function ScreenHeader({ kicker, title, titleLabel, subtitle, headerAccessory }: Omit<ScreenProps, 'children'>) {
  return (
    <View style={styles.header}>
      {kicker || headerAccessory ? (
        <View style={styles.topRow}>
          <AppText variant="kicker" tone="secondary" style={styles.kicker}>
            {kicker}
          </AppText>
          {headerAccessory}
        </View>
      ) : null}
      <AppText variant="display" accessibilityRole="header" accessibilityLabel={titleLabel}>
        {title}
      </AppText>
      {subtitle ? <AppText tone="secondary">{subtitle}</AppText> : null}
    </View>
  );
}

export const screenContentStyle = {
  paddingHorizontal: screenPadding,
  paddingBottom: spacing.xxl,
  gap: spacing.xl,
} as const;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: screenPadding,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  header: {
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  kicker: {
    flex: 1,
  },
});
