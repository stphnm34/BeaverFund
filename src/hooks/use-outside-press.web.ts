import { useEffect, useEffectEvent, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

/** While `active`, calls `onOutside` when anything but `inside` is clicked. */
export function useOutsidePress(inside: RefObject<ComponentRef<typeof View> | null>, active: boolean, onOutside: () => void) {
  const outside = useEffectEvent(onOutside);
  useEffect(() => {
    if (!active) return;
    const onClick = (e: MouseEvent) => {
      // On the web a View's ref is its element.
      const element = inside.current as unknown as HTMLElement | null;
      if (element && !element.contains(e.target as Node)) outside();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [inside, active]);
}
