import { SymbolView, type AndroidSymbol } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

import type { IconName } from '@/domain/models';

interface IconProps {
  /** A Material Symbols name, e.g. 'cake'. */
  name: IconName;
  color: ColorValue;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/** Decorative: give the surrounding control the accessible label. */
export function Icon({ name, color, size = 24, style }: IconProps) {
  return (
    <SymbolView
      name={{ android: name as AndroidSymbol, web: name as AndroidSymbol }}
      tintColor={color}
      size={size}
      style={style}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    />
  );
}
