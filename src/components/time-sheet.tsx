import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { fromClockParts, formatMinute, hourChoices, MINUTE_CHOICES, toClockParts, usesTwelveHourClock, type Period } from '@/lib/clock';
import { formatTime } from '@/lib/format-date';
import { haptics } from '@/lib/haptics';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';

/** One row of a wheel. Five show: the picked one in the middle, two either side. */
const ROW = 56;
const ROWS_SHOWN = 5;
const PERIODS: readonly { value: Period; label: string }[] = [
  { value: 'am', label: 'AM' },
  { value: 'pm', label: 'PM' },
];

interface TimeSheetProps {
  visible: boolean;
  title: string;
  /** 'HH:mm' */
  value: string;
  onClose: () => void;
  onPick: (time: string) => void;
}

/**
 * Picks a time of day on two wheels, in the app's own colours, with AM and PM as
 * two plain buttons where the phone uses a 12-hour clock. The same on Android and iOS.
 */
export function TimeSheet({ visible, title, value, onClose, onPick }: TimeSheetProps) {
  // Each opening starts again from `value`.
  const [opening, setOpening] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpening(opening + 1);
  }
  return (
    <BottomSheet visible={visible} onClose={onClose} contentStyle={styles.sheet}>
      <TimeSheetBody key={opening} title={title} value={value} onClose={onClose} onPick={onPick} />
    </BottomSheet>
  );
}

function TimeSheetBody({ title, value, onClose, onPick }: Omit<TimeSheetProps, 'visible'>) {
  const { colors, accent } = useTheme();
  const [twelveHour] = useState(usesTwelveHourClock);
  const [parts, setParts] = useState(() => toClockParts(value, twelveHour));
  const time = fromClockParts(parts);

  return (
    <>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      <View style={styles.clock}>
        <View style={styles.wheels}>
          <View style={[styles.band, { backgroundColor: colors.surfaceMuted }]} />
          <Wheel
            label="Hour"
            values={hourChoices(twelveHour)}
            initial={parts.hour}
            format={twelveHour ? String : formatMinute}
            onChange={(hour) => setParts((current) => ({ ...current, hour }))}
          />
          <AppText variant="counterSmall" style={styles.colon} importantForAccessibility="no">
            :
          </AppText>
          <Wheel
            label="Minutes"
            values={MINUTE_CHOICES}
            initial={parts.minute}
            format={formatMinute}
            onChange={(minute) => setParts((current) => ({ ...current, minute }))}
          />
        </View>
        {parts.period ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="AM or PM" style={styles.periods}>
            {PERIODS.map((period) => {
              const selected = parts.period === period.value;
              return (
                <Pressable
                  key={period.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={period.label}
                  android_ripple={{ color: colors.ripple }}
                  onPress={() => {
                    if (selected) return;
                    haptics.tap();
                    setParts((current) => ({ ...current, period: period.value }));
                  }}
                  style={[
                    styles.period,
                    selected
                      ? { backgroundColor: accent.strong, borderColor: accent.strong }
                      : { backgroundColor: 'transparent', borderColor: colors.border },
                  ]}
                >
                  <AppText variant="bodyStrong" style={{ color: selected ? accent.onStrong : colors.textSecondary }}>
                    {period.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
      <Button
        label={`Set ${formatTime(time)}`}
        onPress={() => {
          onPick(time);
          onClose();
        }}
      />
    </>
  );
}

interface WheelProps {
  label: string;
  values: readonly number[];
  initial: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

/**
 * A column of numbers that scrolls and settles on one, with a faint click for each
 * number it passes. Tapping a number scrolls to it; screen readers swipe up and down.
 */
function Wheel({ label, values, initial, format, onChange }: WheelProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const ref = useAnimatedRef<Animated.ScrollView>();
  const start = Math.max(0, values.indexOf(initial));
  const [index, setIndex] = useState(start);
  const scrollY = useSharedValue(start * ROW);
  const settled = useSharedValue(start);
  const last = values.length - 1;

  const land = (next: number) => {
    setIndex(next);
    haptics.tick();
    onChange(values[next]);
  };

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
    const next = Math.min(last, Math.max(0, Math.round(event.contentOffset.y / ROW)));
    if (next !== settled.get()) {
      settled.set(next);
      scheduleOnRN(land, next);
    }
  });

  const goTo = (next: number) => {
    const clamped = Math.min(last, Math.max(0, next));
    ref.current?.scrollTo({ y: clamped * ROW, animated: !reduceMotion });
    if (clamped !== settled.get()) {
      settled.set(clamped);
      land(clamped);
    }
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: format(values[index]) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => goTo(index + (event.nativeEvent.actionName === 'increment' ? 1 : -1))}
      style={styles.wheel}
    >
      <Animated.ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={16}
        snapToInterval={ROW}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        contentOffset={{ x: 0, y: start * ROW }}
        onLayout={() => ref.current?.scrollTo({ y: start * ROW, animated: false })}
        contentContainerStyle={styles.wheelContent}
      >
        {values.map((value, i) => (
          <WheelRow key={value} row={i} scrollY={scrollY} text={format(value)} colour={colors.text} onPress={() => goTo(i)} />
        ))}
      </Animated.ScrollView>
    </View>
  );
}

function WheelRow({ row, scrollY, text, colour, onPress }: { row: number; scrollY: SharedValue<number>; text: string; colour: string; onPress: () => void }) {
  // Numbers fade and shrink a little the further they are from the middle.
  const fade = useAnimatedStyle(() => {
    const away = Math.abs(scrollY.get() / ROW - row);
    return {
      opacity: interpolate(away, [0, 1, 2, 3], [1, 0.5, 0.22, 0.08], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(away, [0, 2], [1, 0.84], Extrapolation.CLAMP) }],
    };
  });
  return (
    <Pressable onPress={onPress} style={styles.row} importantForAccessibility="no">
      <Animated.View style={fade}>
        <AppText variant="counterSmall" style={[styles.number, { color: colour }]}>
          {text}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: screenPadding,
    gap: spacing.lg,
  },
  clock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.sm,
  },
  wheels: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW * ROWS_SHOWN,
  },
  // The picked row, behind both wheels.
  band: {
    position: 'absolute',
    left: -spacing.sm,
    right: -spacing.sm,
    top: ROW * Math.floor(ROWS_SHOWN / 2),
    height: ROW,
    borderRadius: radii.row,
  },
  wheel: {
    width: 84,
    height: ROW * ROWS_SHOWN,
  },
  wheelContent: {
    paddingVertical: ROW * Math.floor(ROWS_SHOWN / 2),
  },
  row: {
    height: ROW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontSize: 38,
    lineHeight: 44,
  },
  colon: {
    fontSize: 38,
    lineHeight: 44,
    marginBottom: 4,
  },
  periods: {
    gap: spacing.sm,
  },
  period: {
    width: 72,
    height: 52,
    borderRadius: radii.button,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
