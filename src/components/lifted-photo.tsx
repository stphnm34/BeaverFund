import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { FOLD, LAYER } from '@/constants/wallet';

const { H, HALF, WINDOW, PERSPECTIVE } = FOLD;
/** Height of the picture once it's out, in the wallet's grid units. */
const HEIGHT = 860;
const WIDTH = (HEIGHT * WINDOW.width) / WINDOW.height;

/** The chosen picture, or the beaver when there isn't one. Fills its parent. */
export function Photo({ photo }: { photo: string | null }) {
  return (
    <Image
      source={photo ? { uri: photo } : require('@/assets/images/logo.webp')}
      style={[StyleSheet.absoluteFill, styles.photo]}
      contentFit={photo ? 'cover' : 'contain'}
      // The beaver stands at the bottom, with more of its sky above.
      contentPosition={photo ? 'center' : 'bottom'}
      draggable={false}
      alt=""
    />
  );
}

/** The wallet's picture out of its window: it flies to the middle and turns once on the way. */
export function LiftedPhoto({
  photo,
  unit,
  shown,
  onBack,
}: {
  photo: string | null;
  /** Pixels per grid unit. */
  unit: number;
  shown: boolean;
  onBack: () => void;
}) {
  const lift = useSharedValue(0);
  // Stays until it's back in its window.
  const [there, setThere] = useState(false);
  if (shown && !there) setThere(true);

  useEffect(() => {
    if (!there) return;
    lift.set(
      shown
        ? withSpring(1, { damping: 16, stiffness: 70 })
        : withTiming(0, { duration: 420, easing: Easing.inOut(Easing.cubic) }, (finished) => {
            if (finished) scheduleOnRN(setThere, false);
          }),
    );
  }, [shown, there, lift]);

  const motion = useAnimatedStyle(() => {
    const p = lift.get();
    return {
      transform: [
        { translateX: (1 - p) * (WINDOW.left + WINDOW.width / 2 - HALF) * unit },
        { translateY: -Math.sin(Math.PI * Math.min(1, Math.max(0, p))) * 60 * unit },
        { scale: interpolate(p, [0, 1], [WINDOW.height / HEIGHT, 1]) },
        { perspective: PERSPECTIVE },
        { rotateY: `${360 * p}deg` },
        { rotateZ: `${-2.5 * p}deg` },
      ],
    };
  });
  // Halfway round you see the blank paper on the back.
  const paper = useAnimatedStyle(() => ({ opacity: lift.get() > 0.25 && lift.get() < 0.75 ? 1 : 0 }));

  if (!there) return null;
  return (
    <Animated.View
      style={[
        styles.print,
        {
          left: (HALF - WIDTH / 2) * unit,
          top: ((H - HEIGHT) / 2) * unit,
          width: WIDTH * unit,
          height: HEIGHT * unit,
        },
        motion,
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Put the picture back"
        onPress={onBack}
        style={styles.fill}>
        <View style={styles.fill}>
          <Photo photo={photo} />
        </View>
      </Pressable>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.paper, paper]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  photo: { backgroundColor: '#1F6A7A' },
  print: {
    position: 'absolute',
    zIndex: LAYER.out,
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#FBF8F1',
    boxShadow: '0px 18px 40px rgba(0,0,0,0.5)',
  },
  paper: { backgroundColor: '#EFE9DC', borderRadius: 6 },
});
