import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

interface ProgressBarProps {
  /** 0 to 1. */
  value: number;
  /** Fill colour; defaults to the accent. */
  color?: string;
  /** Track colour; defaults to the muted surface. */
  trackColor?: string;
  height?: number;
}

/** Decorative: always state the progress in text too. */
export function ProgressBar({ value, color, trackColor, height = 6 }: ProgressBarProps) {
  const { colors, accent } = useTheme();
  const share = Math.min(1, Math.max(0, value));
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: trackColor ?? colors.surfaceMuted }]}
    >
      <View style={{ width: `${share * 100}%`, height, borderRadius: height / 2, backgroundColor: color ?? accent.strong }} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    overflow: 'hidden',
  },
});
