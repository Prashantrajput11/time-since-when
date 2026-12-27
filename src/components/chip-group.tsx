import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { IconName } from '@/domain/models';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

interface ChipOption<T extends string> {
  value: T;
  label: string;
  /** A colour dot before the label, e.g. for accent choices. */
  swatch?: string;
  icon?: IconName;
}

interface ChipGroupProps<T extends string> {
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** One row that scrolls sideways, running to the screen edges, instead of wrapping. */
  scroll?: boolean;
}

/** Pick one: pills that wrap (or scroll), the chosen one filled with the accent. */
export function ChipGroup<T extends string>({ options, value, onChange, accessibilityLabel, scroll }: ChipGroupProps<T>) {
  const { colors, accent } = useTheme();
  const chips = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={option.label}
        android_ripple={{ color: colors.ripple }}
        onPress={() => onChange(option.value)}
        style={[styles.chip, { backgroundColor: selected ? accent.strong : colors.surfaceMuted }]}
      >
        {option.swatch ? (
          <View
            style={[styles.swatch, { backgroundColor: option.swatch, borderColor: selected ? accent.onStrong : 'transparent' }]}
          />
        ) : null}
        {option.icon ? <Icon name={option.icon} color={selected ? accent.onStrong : colors.textSecondary} size={18} /> : null}
        <AppText variant="label" tone={selected ? 'onAccent' : 'default'}>
          {option.label}
        </AppText>
      </Pressable>
    );
  });
  if (scroll) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        style={styles.bleed}
        contentContainerStyle={styles.row}
      >
        {chips}
      </ScrollView>
    );
  }
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.group}>
      {chips}
    </View>
  );
}

interface ToggleChipGroupProps<T extends string | number> {
  options: readonly { value: T; label: string }[];
  values: readonly T[];
  onChange: (values: T[]) => void;
  accessibilityLabel: string;
}

/** Pick any number: pills that wrap, each chosen one filled with the accent and ticked. */
export function ToggleChipGroup<T extends string | number>({ options, values, onChange, accessibilityLabel }: ToggleChipGroupProps<T>) {
  const { colors, accent } = useTheme();
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.group}>
      {options.map((option) => {
        const selected = values.includes(option.value);
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            android_ripple={{ color: colors.ripple }}
            onPress={() => onChange(selected ? values.filter((value) => value !== option.value) : [...values, option.value])}
            style={[styles.chip, { backgroundColor: selected ? accent.strong : colors.surfaceMuted }]}
          >
            {selected ? <Icon name="check" color={accent.onStrong} size={18} /> : null}
            <AppText variant="label" tone={selected ? 'onAccent' : 'default'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  bleed: {
    marginHorizontal: -screenPadding,
    flexGrow: 0,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: screenPadding,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.chip,
    overflow: 'hidden',
  },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
});
