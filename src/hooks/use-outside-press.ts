import { useEffect, useEffectEvent, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

import { onPageTouch } from '@/lib/page-touch';

/** While `active`, calls `onOutside` when the page is tapped anywhere but on `inside`. */
export function useOutsidePress(inside: RefObject<ComponentRef<typeof View> | null>, active: boolean, onOutside: () => void) {
  const outside = useEffectEvent(onOutside);
  useEffect(() => {
    if (!active) return;
    return onPageTouch((x, y) =>
      inside.current?.measureInWindow((left, top, width, height) => {
        if (x < left || y < top || x > left + width || y > top + height) outside();
      }),
    );
  }, [inside, active]);
}
