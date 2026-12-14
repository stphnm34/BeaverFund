/** Lets a part of a page hear about taps anywhere on it (phones; in the browser the document does this). */
type Listener = (x: number, y: number) => void;
const listeners = new Set<Listener>();

export function onPageTouch(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const pageTouched: Listener = (x, y) => listeners.forEach((l) => l(x, y));
