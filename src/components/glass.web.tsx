import { StyleSheet, View, type ViewStyle } from 'react-native';

import { GlassShine } from '@/components/glass-shine';
import { withAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A pane of glass that fills its parent: what's behind it shows through, blurred and brighter. `color` makes it coloured glass. */
export function Glass({
  radius,
  dark,
  color,
  density = 0.86,
}: {
  radius: number;
  dark: boolean;
  color?: string;
  /** How much of the colour covers what's behind (0–1). */
  density?: number;
}) {
  const theme = useTheme();
  const filter = `blur(14px) saturate(190%) brightness(${dark ? 1.15 : 1.04})`;
  // React Native's types don't know this web style.
  const behind = { backdropFilter: filter, WebkitBackdropFilter: filter } as ViewStyle;
  return (
    <View style={[StyleSheet.absoluteFill, { borderRadius: radius }]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, backgroundColor: color ? withAlpha(color, density) : withAlpha(theme.tabBar, dark ? 0.38 : 0.34) },
          behind,
        ]}
      />
      <GlassShine radius={radius} dark={dark} coloured={!!color} />
    </View>
  );
}
