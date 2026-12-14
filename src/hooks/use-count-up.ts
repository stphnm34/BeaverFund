import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/** Rolls from the last number shown to `value`, like a counter. */
export function useCountUp(value: number, duration = 800): number {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (still) return;
    const start = performance.now();
    const first = from.current;
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      // Whole pesos while rolling; the exact amount at the end.
      const next = t === 1 ? value : Math.round((first + (value - first) * (1 - (1 - t) ** 3)) / 100) * 100;
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, duration, still]);

  return still ? value : shown;
}
