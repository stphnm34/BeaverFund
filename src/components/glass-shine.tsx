import { StyleSheet, View } from 'react-native';

import { withAlpha } from '@/constants/theme';

/** Light on the edges of a pane of glass: bright along the top, a thin rim, and a glow at the bottom. */
export function GlassShine({ radius, dark, coloured }: { radius: number; dark: boolean; coloured?: boolean }) {
  const white = (alpha: number) => withAlpha('#FFFFFF', alpha * (coloured ? 0.45 : dark ? 0.32 : 1));
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: radius,
          borderWidth: 1,
          borderColor: white(0.6),
          boxShadow: [
            `inset 0px 1.5px 1px ${white(0.95)}`,
            `inset 0px 10px 14px -8px ${white(0.75)}`,
            `inset 0px -1px 1px ${white(0.5)}`,
            `inset 0px -10px 14px -10px ${white(0.6)}`,
            // A hair of shade around it, so the edge shows on white too.
            `0px 0px 0px 0.5px ${withAlpha('#0B1F14', dark ? 0.5 : 0.14)}`,
          ].join(', '),
        },
      ]}
    />
  );
}
