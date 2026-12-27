import { createContext, use, useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { formatCount } from '@/lib/format-date';

import { countIn, easeOut } from './counter-fit';

/** True while Home is opening for the first time today: its numbers count up from 0. */
export const CountUpContext = createContext(false);

const DURATION_MS = 450;

type Run = { from: number; to: number };

/**
 * A counter's text, rolling to a new number when it changes, and counting up
 * from 0 on Home's first open of the day. Still when the phone asks for less motion.
 */
export function useRollingCount(text: string): string {
  const countUp = use(CountUpContext);
  const reduceMotion = useReducedMotion();
  const target = countIn(text);
  const [settled, setSettled] = useState(target);
  const [run, setRun] = useState<Run | null>(() => (countUp && !reduceMotion && target ? { from: 0, to: target } : null));
  const [shown, setShown] = useState(run?.from ?? 0);

  if (target !== settled) {
    setSettled(target);
    const next = settled !== null && target !== null && !reduceMotion ? { from: settled, to: target } : null;
    setRun(next);
    if (next) setShown(next.from);
  }

  useEffect(() => {
    if (!run) return;
    let frame = 0;
    let start: number | null = null;
    const step = (time: number) => {
      start ??= time;
      const progress = Math.min(1, (time - start) / DURATION_MS);
      setShown(Math.round(run.from + (run.to - run.from) * easeOut(progress)));
      if (progress < 1) frame = requestAnimationFrame(step);
      else setRun(null);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [run]);

  return run ? formatCount(shown) : text;
}
