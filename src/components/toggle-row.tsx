import { Pressable, StyleSheet, Switch, View } from 'react-native';

import type { IconName } from '@/domain/models';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

interface ToggleRowProps {
  icon: IconName;
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** A labelled on/off switch; the whole row is the touch target. */
export function ToggleRow({ icon, label, description, value, onChange }: ToggleRowProps) {
  const { scheme, colors, accent } = useTheme();
  // The knob overhangs the track, so it has to stand out from the card too:
  // in dark mode that means a light knob, on the deeper accent.
  const knob =
    scheme === 'dark'
      ? { track: accent.soft, on: colors.text, off: colors.textSecondary }
      : { track: accent.strong, on: colors.surface, off: colors.surface };
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <Icon name={icon} color={colors.textSecondary} size={22} />
      <View style={styles.text}>
        <AppText variant="title">{label}</AppText>
        {description ? (
          <AppText variant="caption" tone="secondary">
            {description}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.surfaceMuted, true: knob.track }}
        thumbColor={value ? knob.on : knob.off}
        importantForAccessibility="no"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
