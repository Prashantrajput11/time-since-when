import { StyleSheet, View } from 'react-native';

import type { IconName, PaletteKey } from '@/domain/models';
import { useTheme } from '@/theme';

import { Icon } from './icon';

/** An icon on a soft rounded square in an item's colour. */
export function IconBadge({ icon, colour, size = 44 }: { icon: IconName; colour: PaletteKey; size?: number }) {
  const { palette } = useTheme();
  const swatch = palette[colour];
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: swatch.tint }]}>
      <Icon name={icon} color={swatch.ink} size={Math.round(size * 0.5)} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
