import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, View } from 'react-native';

import { radii, spacing, useTheme } from '@/theme';

import { AppText } from './app-text';

export interface SnackbarAction {
  label: string;
  onPress: () => void;
}

interface SnackbarMessage {
  id: number;
  text: string;
  actions: readonly SnackbarAction[];
}

const SHOW_FOR_MS = 5000;

/**
 * A short message at the bottom of the screen, with up to two actions such as
 * Undo. Render `element` last in the screen, so it sits above the content.
 */
export function useSnackbar({ bottom = spacing.xl }: { bottom?: number } = {}) {
  const [message, setMessage] = useState<SnackbarMessage | null>(null);
  const nextId = useRef(0);

  const show = (text: string, action?: SnackbarAction | readonly SnackbarAction[]) => {
    nextId.current += 1;
    const actions = action === undefined ? [] : Array.isArray(action) ? action : [action as SnackbarAction];
    setMessage({ id: nextId.current, text, actions });
    // Android reads live regions on its own; iOS needs telling.
    if (Platform.OS === 'ios') {
      const offered = actions.map((a) => a.label).join(' and ');
      AccessibilityInfo.announceForAccessibility(offered ? `${text}. ${offered} available.` : text);
    }
  };

  const element = message ? (
    <Snackbar key={message.id} message={message} bottom={bottom} onDone={() => setMessage(null)} />
  ) : null;
  return { show, element };
}

function Snackbar({ message, bottom, onDone }: { message: SnackbarMessage; bottom: number; onDone: () => void }) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0));
  const finish = useEffectEvent(() => onDone());

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => finish());
    }, SHOW_FOR_MS);
    return () => clearTimeout(timer);
  }, [opacity]);

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.bar,
        {
          bottom,
          opacity,
          backgroundColor: colors.inverse,
          transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
        },
      ]}
    >
      <View style={styles.text}>
        <AppText tone="inverse" numberOfLines={2}>
          {message.text}
        </AppText>
      </View>
      {message.actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          android_ripple={{ color: colors.ripple }}
          hitSlop={8}
          onPress={() => {
            action.onPress();
            onDone();
          }}
          style={styles.action}
        >
          <AppText variant="label" style={{ color: colors.onInverse }}>
            {action.label}
          </AppText>
        </Pressable>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 52,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderRadius: radii.button,
  },
  text: {
    flex: 1,
    paddingVertical: spacing.md,
    paddingRight: spacing.sm,
  },
  action: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.button,
  },
});
