import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';

const PIECES = 20;
const DURATION_MS = 900;

/** The celebrations already shown, so each plays once a day. */
const shown = new Set<string>();

/**
 * True once for `key` (an item and a day) while `due`: the burst plays, with a
 * light buzz, the first time the screen opens that day.
 */
export function useCelebrateOnce(key: string, due: boolean): boolean {
  const [play] = useState(() => due && !shown.has(key));
  useEffect(() => {
    if (!play) return;
    shown.add(key);
    haptics.success();
  }, [play, key]);
  return play;
}

/**
 * Small shapes in the item's colours flying out from the middle of its
 * parent, once. Decorative; nothing shows when the phone asks for less motion.
 */
export function CelebrationBurst({ colours, spread = 160 }: { colours: readonly string[]; spread?: number }) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(120, withTiming(1, { duration: DURATION_MS, easing: Easing.linear })));
  }, [progress]);
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.layer}>
      {Array.from({ length: PIECES }, (_, i) => (
        <Piece key={i} index={i} progress={progress} colour={colours[i % colours.length]} spread={spread} />
      ))}
    </View>
  );
}

function Piece({ index, progress, colour, spread }: { index: number; progress: SharedValue<number>; colour: string; spread: number }) {
  // Evenly round the circle, nudged so it doesn't look drawn with a ruler.
  const angle = (index / PIECES) * 2 * Math.PI + (index % 3) * 0.21;
  const distance = spread * (0.7 + ((index * 37) % 10) / 30);
  const round = index % 2 === 0;
  const size = round ? 10 : 8;
  const style = useAnimatedStyle(() => {
    const t = progress.get();
    // Out fast, then drifting: eased for the movement, plain time for the fade.
    const p = 1 - (1 - t) ** 3;
    return {
      opacity: t === 0 ? 0 : t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45,
      transform: [
        { translateX: Math.cos(angle) * distance * p },
        // A little gravity at the end.
        { translateY: Math.sin(angle) * distance * p + 28 * t * t },
        { rotate: `${t * (round ? 0 : 260)}deg` },
        { scale: 0.6 + 0.4 * Math.min(1, t * 4) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { width: size, height: round ? size : size * 1.6, borderRadius: round ? size / 2 : 1.5, backgroundColor: colour },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  piece: {
    position: 'absolute',
  },
});
