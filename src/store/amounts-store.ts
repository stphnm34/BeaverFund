import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { formatPeso, type Centavos } from '@/lib/money';

/** Whether the home tabs hide amounts (the eye on the wallet). Saved on this device. */
const KEY = 'beaverfi:hide-amounts';

let hidden = false;
let touched = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  hidden = next;
  listeners.forEach((l) => l());
}

AsyncStorage.getItem(KEY)
  .then((v) => {
    if (v === '1' && !touched) set(true);
  })
  .catch(() => {});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function toggleAmounts() {
  touched = true;
  set(!hidden);
  AsyncStorage.setItem(KEY, hidden ? '1' : '0').catch(() => {});
}

/** `peso` formats an amount, or returns dots while amounts are hidden. */
export function useAmounts() {
  const isHidden = useSyncExternalStore(
    subscribe,
    () => hidden,
    () => false,
  );
  return {
    hidden: isHidden,
    toggle: toggleAmounts,
    peso: (amount: Centavos, opts?: { sign?: boolean }) => (isHidden ? '₱ ••••' : formatPeso(amount, opts)),
  };
}
