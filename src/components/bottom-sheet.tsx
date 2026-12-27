import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { radii, spacing, useTheme } from '@/theme';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}

const OPEN_SPRING = { damping: 24, stiffness: 260, mass: 0.9 };
/** How far, or how fast, a drag down has to go to close the sheet. */
const CLOSE_DISTANCE = 96;
const CLOSE_VELOCITY = 0.9;

/**
 * A panel that slides up from the bottom over a dimmed screen. The dim fades on
 * its own. Tapping outside, Back, or dragging the panel down closes it.
 */
export function BottomSheet({ visible, onClose, children, contentStyle }: BottomSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  // Stays mounted while the panel slides away.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  // What the panel showed while open, kept while it slides away: callers often clear it on close.
  const [shown, setShown] = useState(children);
  if (visible && shown !== children) setShown(children);

  const offset = useSharedValue(screenHeight);
  const dim = useSharedValue(0);
  const sheetHeight = useSharedValue(screenHeight);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      dim.set(withTiming(1, { duration: 180 }));
      offset.set(withSpring(0, OPEN_SPRING));
    } else {
      dim.set(withTiming(0, { duration: 160 }));
      offset.set(
        withTiming(sheetHeight.get(), { duration: 200 }, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, mounted, dim, offset, sheetHeight]);

  // Nothing on screen re-renders during a drag, so remaking this when onClose changes is safe.
  const drag = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => {
          offset.set(Math.max(0, g.dy));
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) onClose();
          else offset.set(withSpring(0, OPEN_SPRING));
        },
        onPanResponderTerminate: () => {
          offset.set(withSpring(0, OPEN_SPRING));
        },
      }),
    [offset, onClose],
  );

  const backdrop = useAnimatedStyle(() => ({ opacity: dim.get() }));
  const panel = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.get() }],
  }));

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]}>
          <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={styles.fill} />
        </Animated.View>
        <View style={styles.fill} pointerEvents="box-none" />
        <Animated.View
          {...drag.panHandlers}
          onLayout={(event) => {
            sheetHeight.set(event.nativeEvent.layout.height);
          }}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: insets.bottom + spacing.lg,
              boxShadow: colors.cardShadow,
            },
            contentStyle,
            panel,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          {visible ? children : shown}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  backdrop: {
    backgroundColor: 'rgba(20, 14, 10, 0.4)',
  },
  sheet: {
    borderTopLeftRadius: radii.card + 4,
    borderTopRightRadius: radii.card + 4,
    paddingTop: spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.md,
  },
});
