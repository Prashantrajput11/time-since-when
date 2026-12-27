import { Pressable, StyleSheet, View } from 'react-native';

import type { IconName } from '@/domain/models';
import { haptics } from '@/lib/haptics';
import { radii, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

interface SegmentedControlProps<T extends string> {
  options: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}

/**
 * A two- or three-part switch, for a choice between a few equal options
 * (Theme, Countdown or Since). The chosen part is a raised surface.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            android_ripple={{ color: colors.ripple }}
            onPress={() => {
              if (selected) return;
              haptics.tap();
              onChange(option.value);
            }}
            style={[
              styles.segment,
              selected && { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {option.icon ? <Icon name={option.icon} color={selected ? colors.text : colors.textSecondary} size={18} /> : null}
            <AppText variant="label" tone={selected ? 'default' : 'secondary'} numberOfLines={1}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radii.button,
    gap: 3,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.button - 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
});
