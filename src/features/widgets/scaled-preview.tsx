import { View } from 'react-native';

import { WidgetPreview, type WidgetSetup, type WidgetSize } from '@/services/widgets';

/** Each size as it typically sits on a home screen, in dp: previews draw at this size, then scale. */
export const WIDGET_DP: Record<WidgetSize, { width: number; height: number }> = {
  small: { width: 150, height: 150 },
  medium: { width: 300, height: 146 },
  large: { width: 300, height: 300 },
};

/** A widget drawn by the widgets' own code at its real size, shrunk to `width`. A picture, hidden from screen readers. */
export function ScaledPreview({ size, setup, width }: { size: WidgetSize; setup: WidgetSetup; width: number }) {
  const real = WIDGET_DP[size];
  const scale = Math.min(1, width / real.width);
  if (!WidgetPreview) return null;
  return (
    <View style={{ width: real.width * scale, height: real.height * scale }} importantForAccessibility="no-hide-descendants">
      <WidgetPreview
        size={size}
        setup={setup}
        style={{ width: real.width, height: real.height, transform: [{ scale }], transformOrigin: 'top left' }}
      />
    </View>
  );
}
