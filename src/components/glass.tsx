import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { StyleSheet, View } from 'react-native';

import { GlassShine } from '@/components/glass-shine';
import { withAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** iOS 26 and later draw real glass; some early versions have it without the part that's needed. */
const REAL_GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** A pane of glass that fills its parent. `color` makes it coloured glass. (On the web: glass.web.tsx.) */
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
  if (REAL_GLASS) {
    return (
      <GlassView
        glassEffectStyle="regular"
        tintColor={color && withAlpha(color, density)}
        colorScheme={dark ? 'dark' : 'light'}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
    );
  }
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: radius }]}>
      <BlurView intensity={45} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: color ? withAlpha(color, density) : withAlpha(theme.tabBar, 0.3) }]} />
      <GlassShine radius={radius} dark={dark} coloured={!!color} />
    </View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
