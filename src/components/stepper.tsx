import { StyleSheet, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { IconButton } from './icon-button';

interface StepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** What the number counts, for screen readers: 'weeks'. */
  unit: string;
}

/** [–] 3 [+] */
export function Stepper({ value, min, max, onChange, unit }: StepperProps) {
  const { colors } = useTheme();
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${value} ${unit}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + 1));
        if (event.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - 1));
      }}
    >
      <IconButton
        icon="remove"
        label="Fewer"
        background={colors.surfaceMuted}
        color={value <= min ? colors.textTertiary : colors.text}
        onPress={() => onChange(Math.max(min, value - 1))}
      />
      <AppText variant="counterSmall" style={styles.value}>
        {value}
      </AppText>
      <IconButton
        icon="add"
        label="More"
        background={colors.surfaceMuted}
        color={value >= max ? colors.textTertiary : colors.text}
        onPress={() => onChange(Math.min(max, value + 1))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  value: {
    minWidth: 36,
    textAlign: 'center',
  },
});
