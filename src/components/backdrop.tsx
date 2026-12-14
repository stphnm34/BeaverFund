import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Drawn by scripts/backdrop. */
const ART = {
  light: {
    sky: require('@/assets/images/backdrop/sky-light.webp'),
    hills: require('@/assets/images/backdrop/hills-light.webp'),
  },
  dark: {
    sky: require('@/assets/images/backdrop/sky-dark.webp'),
    hills: require('@/assets/images/backdrop/hills-dark.webp'),
  },
};

/** The picture behind a page: it stays still while the page scrolls over it. */
export function Backdrop() {
  const dark = useTheme().background === Colors.dark.background;
  const art = dark ? ART.dark : ART.light;
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.clip]}>
      <Image source={art.sky} style={StyleSheet.absoluteFill} contentFit="fill" alt="" />
      <Image source={art.hills} style={styles.hills} contentFit="cover" alt="" />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 320 },
});
