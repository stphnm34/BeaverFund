import { useRef, type ComponentRef } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

import { Spacing } from '@/constants/theme';

/**
 * Scrolls a page to something that opens on it. Give `page` to the Screen and
 * `onLayout` to the part that opens, then call `reveal` when opening it.
 * `above` is how much of the page to keep in view above that part.
 */
export function useReveal(above: number = Spacing.three) {
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const top = useRef(0);
  const waiting = useRef(false);
  const scroll = () => page.current?.scrollTo({ y: Math.max(0, top.current - above), animated: true });

  return {
    page,
    onLayout: (e: LayoutChangeEvent) => {
      top.current = e.nativeEvent.layout.y;
      if (waiting.current) scroll();
      waiting.current = false;
    },
    /** If it isn't on the page yet, this waits until it is. */
    reveal: (alreadyOpen: boolean) => {
      if (alreadyOpen) scroll();
      else waiting.current = true;
    },
  };
}
