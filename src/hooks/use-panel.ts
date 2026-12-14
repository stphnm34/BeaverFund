import { useEffect, useState } from 'react';

import { useReveal } from '@/hooks/use-reveal';

/**
 * Forms that open on a page, one at a time. Opening one scrolls to it.
 * `above` is how much of the page to keep in view above it.
 * `done` is the one that was just finished, for a short confirmation.
 */
export function usePanel<T extends string>(above?: number) {
  const [panel, setPanel] = useState<T | null>(null);
  const [done, setDone] = useState<T | null>(null);
  const { page, onLayout, reveal } = useReveal(above);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 5000);
    return () => clearTimeout(timer);
  }, [done]);

  const close = () => setPanel(null);
  const show = (next: T) => {
    setDone(null);
    setPanel(next);
    reveal(panel !== null);
  };

  return {
    panel,
    done,
    /** Give these to the Screen and to the part that opens. */
    page,
    onLayout,
    show,
    close,
    toggle: (next: T) => (panel === next ? close() : show(next)),
    finish: (what: T | null) => {
      setPanel(null);
      setDone(what);
    },
  };
}
