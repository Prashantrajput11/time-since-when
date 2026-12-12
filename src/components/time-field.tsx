import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { formatTime } from '@/lib/format-date';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

const pad = (n: number) => String(n).padStart(2, '0');

/** Opens Android's clock dialog on `value` ('HH:mm') and reports the picked time. */
export function pickTime(value: string, onPick: (time: string) => void) {
  if (Platform.OS !== 'android') return;
  const [hours, minutes] = value.split(':').map(Number);
  DateTimePickerAndroid.open({
    value: new Date(2000, 0, 1, hours, minutes),
    mode: 'time',
    onChange: (event, picked) => {
      if (event.type === 'set' && picked) onPick(`${pad(picked.getHours())}:${pad(picked.getMinutes())}`);
    },
  });
}

interface TimeFieldProps {
  label: string;
  /** 'HH:mm' */
  value: string;
  onChange: (time: string) => void;
}

export function TimeField({ label, value, onChange }: TimeFieldProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${formatTime(value)}`}
      accessibilityHint="Opens a clock to change the time"
      android_ripple={{ color: colors.ripple }}
      onPress={() => pickTime(value, onChange)}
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
