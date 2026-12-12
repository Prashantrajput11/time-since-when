import { Pressable, StyleSheet } from 'react-native';

import type { IconName } from '@/domain/models';
import { spacing, useTheme } from '@/theme';

import { Icon } from './icon';

/** The floating add button, bottom right. */
export function Fab({ icon = 'add', label, onPress }: { icon?: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={[
        styles.fab,
        { backgroundColor: colors.inverse, boxShadow: colors.cardShadow },
      ]}
    >
      <Icon name={icon} color={colors.onInverse} size={30} />
    </Pressable>
  );
}

export const FAB_CLEARANCE = 96;

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
