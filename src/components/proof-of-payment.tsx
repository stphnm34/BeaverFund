import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Icon, useSurface } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Icons } from '@/lib/icons';
import { scanReceipt, type Receipt } from '@/lib/receipt';

const PREVIEW = { width: 84, height: 120 };

/** Upload a picture of a receipt. Its reference number is read from it right away. */
export function ProofOfPayment({
  receipt,
  onChange,
  problem,
}: {
  receipt: Receipt | null;
  onChange: (receipt: Receipt | null) => void;
  /** Why this receipt can't be used, e.g. its number was already sent. */
  problem?: string;
}) {
  const theme = useTheme();
  const surface = useSurface();
  /** The picture being read. */
  const [reading, setReading] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const choose = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (picked.canceled) return;
    const { uri } = picked.assets[0];
    onChange(null);
    setFailed(false);
    setReading(uri);
    try {
      onChange(await scanReceipt(uri));
    } catch (e) {
      console.warn('BeaverFund: could not read the receipt', e);
      setFailed(true);
    }
    setReading(null);
  };

  const picture = reading ?? receipt?.picture;
  const found = typeof receipt?.reference === 'object' ? receipt.reference.value : null;
  const bad = failed || receipt?.reference === 'unclear' || !!problem;

  const title = reading
    ? 'Reading the reference number…'
    : failed
      ? 'That picture couldn’t be opened'
      : receipt?.reference === 'unclear'
        ? 'Can’t read the reference number'
        : problem
          ? 'Already used'
          : 'Reference number';
  const text = reading
    ? 'This takes a few seconds.'
    : failed
      ? 'Check your connection, or try another picture.'
      : receipt?.reference === 'unclear'
        ? 'It’s blurred or cut off, so this can’t be sent. Upload a clear screenshot of the whole receipt.'
        : (problem ?? (found ? 'Make sure it matches your receipt.' : 'Type it below, exactly as on your receipt.'));

  return (
    <View style={styles.wrap}>
      <ThemedText type="footnote" themeColor="textSecondary" style={styles.heading}>
        Proof of payment
      </ThemedText>
      {picture || failed ? (
        <View style={[styles.box, surface]}>
          {picture ? (
            <View style={[styles.preview, { backgroundColor: theme.fill }]}>
              <Image
                source={{ uri: picture }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                alt="Your proof of payment"
              />
              {reading ? <ScanLine color={theme.tint} /> : null}
            </View>
          ) : null}
          <View style={styles.result} accessibilityLiveRegion="polite" aria-live="polite">
            <View style={styles.line}>
              {reading ? null : (
                <Animated.View key={title} entering={ZoomIn.duration(250)}>
                  <Icon
                    name={bad ? Icons.warning : { ios: 'checkmark.circle.fill', md: 'check_circle' }}
                    size={20}
                    color={bad ? theme.red : theme.green}
                  />
                </Animated.View>
              )}
              <ThemedText type="subheadline" style={[styles.shrink, bad && !reading ? { color: theme.red } : null]}>
                {title}
              </ThemedText>
            </View>
            {found && !reading ? (
              <Animated.View entering={FadeIn.duration(300)}>
                <ThemedText type="headline" selectable>
                  {found}
                </ThemedText>
              </Animated.View>
            ) : null}
            <ThemedText type="footnote" themeColor="textSecondary">
              {text}
            </ThemedText>
            {reading ? null : (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={choose}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedText type="subheadline" style={{ color: theme.tint }}>
                  Change picture
                </ThemedText>
              </Pressable>
            )}
          </View>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Upload proof of payment"
          onPress={choose}
          style={({ pressed }) => [
            styles.box,
            styles.empty,
            surface,
            { borderColor: theme.tint },
            pressed && styles.pressed,
          ]}>
          <Icon name={Icons.upload} size={30} color={theme.tint} />
          <ThemedText type="headline" style={{ color: theme.tint }}>
            Upload proof of payment
          </ThemedText>
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.centered}>
            A screenshot of your GCash, Maya or bank receipt. The reference number is read from it.
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

/** A line of light going up and down the receipt while it's being read. */
function ScanLine({ color }: { color: string }) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [at]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: at.get() * (PREVIEW.height - 3) }] }));
  return (
    <>
      <View style={[StyleSheet.absoluteFill, styles.dim]} />
      <Animated.View style={[styles.scan, { backgroundColor: color, boxShadow: `0px 0px 12px 3px ${color}` }, motion]} />
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  heading: { textTransform: 'uppercase', paddingHorizontal: Spacing.three },
  box: { flexDirection: 'row', gap: Spacing.three, padding: Spacing.three, borderRadius: 18 },
  empty: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    paddingVertical: Spacing.four,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  centered: { textAlign: 'center' },
  preview: { ...PREVIEW, borderRadius: 10, overflow: 'hidden' },
  result: { flex: 1, gap: 4, justifyContent: 'center', alignItems: 'flex-start' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  dim: { backgroundColor: 'rgba(0,0,0,0.25)' },
  scan: { position: 'absolute', left: 0, right: 0, top: 0, height: 3 },
  pressed: { opacity: 0.6 },
});
