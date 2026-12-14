import { Image } from 'expo-image';
import { use, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { BankLogo, findLogo } from '@/components/bank-logo';
import { ThemedText } from '@/components/themed-text';
import { Icon, PageScrollGesture } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { FOLD, LAYER } from '@/constants/wallet';
import { CARD, INK_ON, SHEEN, type WalletCard } from '@/constants/wallet-cards';
import { useAmounts } from '@/store/amounts-store';

const { H, HALF, POCKET_TOP, CARD_TOP } = FOLD;
// A card is laid out at the size it has when it's out, and shrunk to fit the pocket.
const CARD_W = 1120;
const CARD_H = 706;
const SMALL = 520 / CARD_W;
const SMALL_H = CARD_H * SMALL;
/** Pushed down, only this much of each card shows (less with many cards). */
const TUCKED_PEEK = 50;
/** Scrolled down this far, a card is out of sight in the pocket… */
const SUNK = POCKET_TOP + 14;
/** …and gets shorter, so it doesn't stick out below the wallet. */
const FLOOR = H - 4;

/** Scrolled up, cards stop at the top and the next one slides over them. */
function inWallet(top: number) {
  'worklet';
  return Math.min(SUNK, Math.max(CARD_TOP, top));
}

/**
 * A card in the folding wallet's pocket, with its name and amount above the
 * edge. Tapped or pulled up, it comes out, grows and shows its details. When
 * the cards scroll, pulling moves them all, so only a tap takes one out. Held
 * for a moment, it can be dragged to another place in the pocket.
 */
export function PocketCard({
  card,
  unit,
  top,
  step,
  behind,
  count,
  usable,
  tucked,
  wait,
  out,
  onOut,
  onBack,
  onFocus,
  carried,
  onLift,
  onMove,
  onDrop,
  scrolled,
  scrollEnd,
  onScrolled,
}: {
  card: WalletCard;
  /** Pixels per grid unit. */
  unit: number;
  /** Where its top edge sits, in grid units. */
  top: number;
  /** From its top edge to the next card's. */
  step: number;
  /** How many cards are in front of this one. */
  behind: number;
  /** How many cards there are. */
  count: number;
  /** The wallet is open. */
  usable: boolean;
  /** Pushed down so only the edge shows. */
  tucked: boolean;
  /** Delay before moving up or down in the pocket, so the cards follow each other. */
  wait: number;
  out: boolean;
  onOut: () => void;
  onBack: () => void;
  onFocus: () => void;
  /** It's being dragged to another place. */
  carried: boolean;
  onLift: () => void;
  /** Gets the place it's over now, counted from the back. */
  onMove: (slot: number) => void;
  onDrop: () => void;
  /** How far the cards are scrolled down, in grid units, from 0 to `scrollEnd` (0 when they all fit). */
  scrolled: SharedValue<number>;
  scrollEnd: number;
  /** Gets how many cards are down in the pocket after a swipe. */
  onScrolled: (sunk: number) => void;
}) {
  const { peso } = useAmounts();
  const pageScroll = use(PageScrollGesture);
  const { source, ink, shade } = CARD[card.finish];
  const ink2 = { color: ink, textShadowColor: shade, textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };
  const ready = usable && !tucked;

  // Taking a card out: up until it's clear of what's in front of it (way = 0.5),
  // then in front of everything and into the middle, growing (way = 1).
  const rest = top + SMALL_H / 2 - H / 2;
  const nextEdge = top + step;
  const clear = nextEdge - 8 - SMALL_H / 2 - H / 2;
  const tuckedTop = POCKET_TOP - Math.min(TUCKED_PEEK, 300 / count) * (behind + 1);
  const scrolls = scrollEnd > 0;

  const [raised, setRaised] = useState(false);
  const moving = out !== raised;
  const way = useSharedValue(0);
  const tuck = useSharedValue(1);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const dragFrom = useSharedValue(0);
  // Where it sits (grid units, before scrolling), and while it's carried, where the finger has it.
  const seat = useSharedValue(top);
  const carry = useSharedValue(0);
  const carryFrom = useSharedValue(0);
  const carryTop = useSharedValue(0);
  const lastDrag = useRef(0);

  useEffect(() => {
    if (out === raised) return;
    dx.set(withTiming(0, { duration: 160 }));
    dy.set(withTiming(0, { duration: 160 }));
    way.set(
      withTiming(0.5, { duration: 230, easing: Easing.out(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(setRaised, out);
      }),
    );
  }, [out, raised, way, dx, dy]);

  useEffect(() => {
    way.set(withSpring(raised ? 1 : 0, { damping: 17, stiffness: 120 }));
  }, [raised, way]);

  useEffect(() => {
    tuck.set(
      withDelay(
        wait,
        tucked
          ? withTiming(1, { duration: 320, easing: Easing.in(Easing.cubic) })
          : withSpring(0, { damping: 17, stiffness: 130 }),
      ),
    );
  }, [tucked, wait, tuck]);

  useEffect(() => {
    if (!carried) seat.set(withTiming(top, { duration: 240, easing: Easing.out(Easing.cubic) }));
  }, [top, carried, seat]);

  const noteDrag = () => {
    lastDrag.current = Date.now();
  };
  const toClear = (clear - rest) * unit;
  const pan = usePanGesture({
    enabled: ready && !moving,
    // In the pocket only an upward pull counts, so swiping down still scrolls the page.
    activeOffsetY: raised || scrolls ? [-8, 8] : [-8, 10000],
    failOffsetY: raised || scrolls ? undefined : [-10000, 12],
    block: pageScroll ?? undefined,
    onActivate: () => {
      'worklet';
      dragFrom.set(scrolled.get());
    },
    onUpdate: (e) => {
      'worklet';
      if (raised) {
        dx.set(e.translationX * 0.5);
        dy.set(e.translationY * 0.8);
      } else if (scrolls) {
        scrolled.set(Math.min(scrollEnd, Math.max(0, dragFrom.get() + e.translationY / unit)));
      } else {
        // Pulled straight up; once it's clear it gets heavier.
        const p = (0.5 * Math.min(0, e.translationY)) / toClear;
        way.set(Math.min(0.5, p));
        dy.set(p > 0.5 ? (e.translationY - toClear) * 0.3 : 0);
        dx.set(e.translationX * 0.3);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      scheduleOnRN(noteDrag);
      if (scrolls && !raised) {
        // Stop with whole cards showing, further along after a quick swipe.
        const sunk = Math.round((scrolled.get() + (e.velocityY * 0.15) / unit) / step);
        const to = Math.min(scrollEnd, Math.max(0, sunk * step));
        scrolled.set(withTiming(to, { duration: 260, easing: Easing.out(Easing.cubic) }));
        scheduleOnRN(onScrolled, Math.round(to / step));
        return;
      }
      const far = raised
        ? Math.abs(e.translationY) > 60 || Math.abs(e.velocityY) > 800
        : e.translationY < -34 || e.velocityY < -700;
      if (far && !e.canceled) scheduleOnRN(raised ? onBack : onOut);
      else {
        dx.set(withSpring(0, { damping: 16, stiffness: 180 }));
        dy.set(withSpring(0, { damping: 16, stiffness: 180 }));
        way.set(withSpring(raised ? 1 : 0, { damping: 17, stiffness: 160 }));
      }
    },
  });

  const hold = usePanGesture({
    enabled: ready && !out && !moving && count > 1,
    activateAfterLongPress: 260,
    block: pageScroll ?? undefined,
    onActivate: () => {
      'worklet';
      const at = inWallet(seat.get() + scrolled.get());
      carryFrom.set(at);
      carryTop.set(at);
      carry.set(1);
      scheduleOnRN(noteDrag);
      scheduleOnRN(onLift);
    },
    onUpdate: (e) => {
      'worklet';
      // A little past the first and last place in view, so the cards scroll along.
      const highest = CARD_TOP - step * 0.6;
      const lowest = POCKET_TOP - step * 0.4;
      carryTop.set(Math.min(lowest, Math.max(highest, carryFrom.get() + e.translationY / unit)));
      dx.set(e.translationX * 0.12);
    },
    onDeactivate: () => {
      'worklet';
      seat.set(carryTop.get() - scrolled.get());
      carry.set(0);
      dx.set(withSpring(0, { damping: 16, stiffness: 180 }));
      scheduleOnRN(noteDrag);
      scheduleOnRN(onDrop);
    },
  });
  useAnimatedReaction(
    () => {
      if (!carry.get()) return -1;
      const slot = Math.round((carryTop.get() - scrolled.get() - POCKET_TOP) / step + count);
      return Math.min(count - 1, Math.max(0, slot));
    },
    (slot, before) => {
      if (slot >= 0 && slot !== before) scheduleOnRN(onMove, slot);
    },
  );
  const gesture = useCompetingGestures(pan, hold);

  const lift = useSharedValue(0);
  useEffect(() => {
    lift.set(withSpring(carried ? 1 : 0, { damping: 15, stiffness: 220 }));
  }, [carried, lift]);

  const motion = useAnimatedStyle(() => {
    const p = way.get();
    const raw = carry.get() ? carryTop.get() : seat.get() + scrolled.get();
    const pushed = tuck.get() * Math.max(0, 1 - 2 * p);
    // The bounce on the way up stays inside the leather.
    const edge = Math.max(CARD_TOP - 30, inWallet(raw) + (tuckedTop - inWallet(raw)) * pushed);
    const tall = Math.min(SMALL_H, FLOOR - edge);
    const from = edge + tall / 2 - H / 2;
    const over = Math.min(POCKET_TOP, inWallet(raw + step)) - 8 - SMALL_H / 2 - H / 2;
    const covered = scrolls && !carry.get() && raw <= CARD_TOP - step + 1 && p < 0.02 && pushed < 0.02;
    return {
      opacity: covered ? 0 : 1,
      transform: [
        { translateX: interpolate(p, [0, 0.5, 1], [HALF / 2, HALF / 2, 0]) * unit + dx.get() },
        { translateY: (interpolate(p, [0, 0.5, 1], [from, over, 0])) * unit + dy.get() },
        { rotateZ: `${dx.get() * 0.05}deg` },
        { scale: interpolate(p, [0, 0.5, 1], [SMALL, SMALL, 1]) * (1 + 0.05 * lift.get()) },
        { scaleY: interpolate(p, [0, 0.5], [tall / SMALL_H, 1], 'clamp') },
      ],
    };
  });
  const strip = useAnimatedStyle(() => ({
    opacity: interpolate(way.get(), [0.5, 0.8], [1, 0], 'clamp') * (1 - Math.min(1, Math.max(0, tuck.get()))),
  }));
  const sheen = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(way.get(), [0, 1], [-0.85, 1.1]) * CARD_W * unit + dx.get() * 3 }],
  }));

  const amount = typeof card.amount === 'string' ? card.amount : peso(card.amount);
  // With more cards or on narrow phones the strip between two cards is lower, so its text shrinks with it.
  const fit = Math.min(1, (unit * step) / 41);
  const logo = findLogo(card.label);
  const tap = () => {
    // Letting go of a drag isn't a tap.
    if (moving || Date.now() - lastDrag.current < 350) return;
    if (out) onBack();
    else onOut();
  };

  return (
    <View
      pointerEvents={ready ? 'box-none' : 'none'}
      aria-hidden={!ready}
      accessibilityElementsHidden={!ready}
      importantForAccessibility={ready ? 'auto' : 'no-hide-descendants'}
      style={[
        styles.layer,
        {
          left: (HALF - CARD_W / 2) * unit,
          top: ((H - CARD_H) / 2) * unit,
          width: CARD_W * unit,
          height: CARD_H * unit,
        },
        { zIndex: raised ? LAYER.out : count - behind },
      ]}>
      <GestureDetector gesture={gesture} touchAction="none" userSelect="none">
        <Animated.View style={[styles.card, raised && styles.cardOut, motion]}>
          <Pressable
            accessibilityRole="button"
            aria-expanded={out}
            accessibilityLabel={`${card.label}, ${amount}`}
            accessibilityHint={out ? 'Puts the card back' : 'Takes the card out'}
            focusable={ready}
            onPress={tap}
            onFocus={onFocus}
            style={styles.cardFill}>
            <Image source={source} style={StyleSheet.absoluteFill} contentFit="fill" draggable={false} />
            <Animated.View style={[styles.sheen, sheen]}>
              <Image source={SHEEN} style={StyleSheet.absoluteFill} contentFit="fill" />
            </Animated.View>
          </Pressable>
          {/* What shows above the pocket. The card is shrunk there, so this is drawn bigger. */}
          <Animated.View pointerEvents="none" style={[styles.layer, styles.strip, { top: 10 * fit }, strip]}>
            <View style={[styles.layer, styles.stripLogo, { top: 8 * fit }]}>
              <BankLogo name={card.label} height={40 * fit} />
            </View>
            <ThemedText numberOfLines={1} style={[styles.stripLabel, { fontSize: 23 * fit, lineHeight: 29 * fit }, ink2]}>
              {card.label}
            </ThemedText>
            <ThemedText numberOfLines={1} style={[styles.stripAmount, { fontSize: 31 * fit, lineHeight: 39 * fit }, ink2]}>
              {amount}
            </ThemedText>
          </Animated.View>
          {raised ? (
            <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
              <Animated.View entering={FadeIn.delay(120)} pointerEvents="none" style={styles.cardLine}>
                {logo ? <BankLogo name={card.label} height={26} /> : <Icon name={card.icon} size={18} color={ink} />}
                <ThemedText type="subheadline" numberOfLines={1} style={[styles.grow, styles.bold, ink2]}>
                  {/* The logo already says it, unless the user added something to the name. */}
                  {logo?.name.toLowerCase() === card.label.toLowerCase() ? '' : card.label}
                </ThemedText>
                <ThemedText type="subheadline" numberOfLines={1} style={[styles.bold, ink2]}>
                  {amount}
                </ThemedText>
              </Animated.View>
              <View pointerEvents="box-none" style={styles.details}>
                {card.rows.map((row, i) => (
                  <Animated.View
                    key={row.label}
                    pointerEvents="none"
                    entering={FadeInDown.delay(180 + 60 * i)}
                    style={styles.detail}>
                    <ThemedText type="subheadline" numberOfLines={1} style={[styles.grow, ink2]}>
                      {row.label}
                    </ThemedText>
                    <ThemedText type="subheadline" numberOfLines={1} style={[styles.bold, ink2]}>
                      {row.value}
                    </ThemedText>
                  </Animated.View>
                ))}
                <Animated.View entering={FadeIn.delay(380)} pointerEvents="box-none" style={styles.foot}>
                  <ThemedText type="caption" style={[styles.grow, styles.untouchable, ink2]}>
                    Tap outside to close
                  </ThemedText>
                  {card.action ? (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={6}
                      onPress={card.action.onPress}
                      style={({ pressed }) => [styles.action, { backgroundColor: ink }, pressed && styles.pressed]}>
                      <ThemedText type="footnote" style={[styles.bold, { color: INK_ON[card.finish] }]}>
                        {card.action.label}
                      </ThemedText>
                    </Pressable>
                  ) : null}
                </Animated.View>
              </View>
            </View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute' },
  card: { flex: 1, borderRadius: 18, boxShadow: '0px -3px 12px rgba(0,0,0,0.4)' },
  cardOut: { boxShadow: '0px 14px 34px rgba(0,0,0,0.55)' },
  cardFill: { flex: 1, borderRadius: 18, overflow: 'hidden' },
  sheen: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '85%', pointerEvents: 'none' },
  strip: { left: 22, right: 22 },
  stripLogo: { right: 0 },
  stripLabel: { fontWeight: 600, opacity: 0.95 },
  stripAmount: { fontWeight: 700, fontVariant: ['tabular-nums'] },
  cardLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, height: 44, paddingHorizontal: 16 },
  details: { flex: 1, paddingHorizontal: 16, paddingBottom: 12, justifyContent: 'space-between' },
  detail: { flexDirection: 'row', gap: Spacing.two },
  grow: { flex: 1 },
  bold: { fontWeight: 700, fontVariant: ['tabular-nums'] },
  foot: { flexDirection: 'row', alignItems: 'center', minHeight: 30 },
  action: { borderRadius: 15, height: 30, paddingHorizontal: 14, justifyContent: 'center' },
  untouchable: { pointerEvents: 'none' },
  pressed: { opacity: 0.6 },
});
