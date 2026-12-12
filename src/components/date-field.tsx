import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { parseDate, today as civilDateOf, type CivilDate } from '@/domain/calculations';
import { formatLongDateWithYear } from '@/lib/format-date';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Icon } from './icon';

/** Local noon on the day, so the picker shows the right date in every time zone. */
function toPickerDate(date: CivilDate): Date {
  const { year, month, day } = parseDate(date);
  const local = new Date(year, month - 1, day, 12);
  local.setFullYear(year);
  return local;
}

/** Opens Android's date dialog on `value` and reports the picked day. */
export function pickDate(value: CivilDate, title: string, onPick: (date: CivilDate) => void) {
  if (Platform.OS !== 'android') return;
  DateTimePickerAndroid.open({
    value: toPickerDate(value),
    mode: 'date',
    title,
    onChange: (event, picked) => {
      if (event.type === 'set' && picked) onPick(civilDateOf(picked));
    },
  });
}

interface DateFieldProps {
  label: string;
  value: CivilDate;
  onChange: (date: CivilDate) => void;
  /** Under the date, e.g. 'in 14 days'. */
  helper?: string;
  error?: string;
}

export function DateField({ label, value, onChange, helper, error }: DateFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatLongDateWithYear(value)}${helper ? `, ${helper}` : ''}`}
        accessibilityHint="Opens a calendar to change the date"
        android_ripple={{ color: colors.ripple }}
        onPress={() => pickDate(value, label, onChange)}
        style={styles.row}
      >
        <Icon name="calendar_today" color={colors.textSecondary} size={22} />
        <View style={styles.text}>
          <AppText variant="caption" tone="secondary">
            {label}
          </AppText>
          <AppText variant="title">{formatLongDateWithYear(value)}</AppText>
          {helper ? (
            <AppText variant="label" tone="accent">
              {helper}
            </AppText>
          ) : null}
        </View>
        <Icon name="expand_more" color={colors.textSecondary} size={22} />
      </Pressable>
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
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
