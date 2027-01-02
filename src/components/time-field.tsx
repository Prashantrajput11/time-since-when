import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatTime } from '@/lib/format-date';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';
import { TimeSheet } from './time-sheet';

interface TimeFieldProps {
  label: string;
  /** The time sheet's title; `label` if left out. */
  title?: string;
  /** 'HH:mm' */
  value: string;
  onChange: (time: string) => void;
}

export function TimeField({ label, title, value, onChange }: TimeFieldProps) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatTime(value)}`}
        accessibilityHint="Opens a clock to change the time"
        android_ripple={{ color: colors.ripple }}
        onPress={() => setOpen(true)}
        style={styles.row}
      >
        <Icon name="schedule" color={colors.textSecondary} size={22} />
        <View style={styles.text}>
          <AppText variant="caption" tone="secondary">
            {label}
          </AppText>
          <AppText variant="title">{formatTime(value)}</AppText>
        </View>
        <Icon name="expand_more" color={colors.textSecondary} size={22} />
      </Pressable>
      <TimeSheet visible={open} title={title ?? label} value={value} onClose={() => setOpen(false)} onPick={onChange} />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
