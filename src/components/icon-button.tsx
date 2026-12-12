import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import type { IconName } from '@/domain/models';
import { useTheme } from '@/theme';

import { Icon } from './icon';

interface IconButtonProps {
  icon: IconName;
  /** What a screen reader says, e.g. 'Back'. */
  label: string;
  onPress: () => void;
  color?: string;
  /** Round background, e.g. over photos. */
  background?: string;
  size?: number;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A round 44dp icon-only button. */
export function IconButton({ icon, label, onPress, color, background, size = 44, selected, style }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      android_ripple={{ color: colors.ripple, borderless: true, radius: size / 2 }}
      hitSlop={4}
      onPress={onPress}
      style={[styles.button, { width: size, height: size, borderRadius: size / 2, backgroundColor: background }, style]}
    >
      <Icon name={icon} color={color ?? colors.text} size={Math.round(size * 0.5)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
