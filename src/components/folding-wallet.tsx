import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { LiftedPhoto, Photo } from '@/components/lifted-photo';
import { PocketCard } from '@/components/pocket-card';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { FOLD, LAYER, type Box } from '@/constants/wallet';
import { CARD, SHEEN, type WalletCard } from '@/constants/wallet-cards';
import { useCountUp } from '@/hooks/use-count-up';
import { useOutsidePress } from '@/hooks/use-outside-press';
import { useTheme } from '@/hooks/use-theme';
import { Icons } from '@/lib/icons';
import type { Centavos } from '@/lib/money';
import type { WalletName } from '@/lib/personal';
import { useAmounts } from '@/store/amounts-store';
import { usePersonal } from '@/store/personal-store';

/** The pictures are drawn by scripts/wallet-art. */
const LEATHER = {
  forest: {
    cover: require('@/assets/images/wallet/cover-forest.webp'),
    photo: require('@/assets/images/wallet/photo-forest.webp'),
    base: require('@/assets/images/wallet/base-forest.webp'),
    pocket: require('@/assets/images/wallet/pouch-forest.webp'),
    /** The bend at the fold. */
    spine: '#0D2A1E',
    shade: '#04120C',
  },
  cognac: {
    cover: require('@/assets/images/wallet/cover-cognac.webp'),
    photo: require('@/assets/images/wallet/photo-cognac.webp'),
    base: require('@/assets/images/wallet/base-cognac.webp'),
    pocket: require('@/assets/images/wallet/pouch-cognac.webp'),
    spine: '#3E1F0E',
    shade: '#170A03',
  },
};

const { W, H, HALF, WINDOW, POCKET_TOP, CARD_TOP, MAX_STEP, CARDS_SHOWN, PERSPECTIVE } = FOLD;
/** Closed, the wallet is half as wide, so it's shown a little bigger. */
const CLOSED_SCALE = 1.25;
const TURN = { duration: 800, easing: Easing.inOut(Easing.cubic) };

/**
 * A folding wallet. Closed, the cover shows the total and how many cards are
 * inside. Tap it and it opens: the picture on the left, the cards on the right
 * with their amounts showing. Tap a card (or pull it up) or the picture to take
 * it out; tap the leather to close the wallet. Back card first. With more
 * than four, the cards scroll.
 */
export function FoldingWallet({
  name,
  leather,
  cards: given,
  total,
  caption,
  photo,
  onAdd,
  spotlight,
}: {
  /** Which wallet this is: each user can put its cards in their own order. */
  name: WalletName;
  leather: keyof typeof LEATHER;
  cards: WalletCard[];
  total: Centavos;
  caption: string;
  photo: string | null;
  /** Shows an Add card button under the open wallet. */
  onAdd?: () => void;
  /** The id of a card that was just saved: the cards scroll to it. */
  spotlight?: string | null;
}) {
  const theme = useTheme();
  const { hidden, toggle, peso } = useAmounts();
  const rolling = useCountUp(total);
  const { orders, setOrder } = usePersonal();
  const cards = arrange(given, orders[name]);
  const { spine, shade: dark, ...hide } = LEATHER[leather];
  const [width, setWidth] = useState(0);
  const unit = width / W;
  const step = Math.min(MAX_STEP, (POCKET_TOP - CARD_TOP) / Math.min(CARDS_SHOWN, cards.length));
  const [open, setOpen] = useState(false);
  /** What's been taken out of the wallet: a card, or the picture. */
  const [taken, setOut] = useState<string | null>(null);
  const out = taken === PHOTO || cards.some((c) => cardKey(c) === taken) ? taken : null;

  // With more cards than fit, the first ones show and the rest are down in the pocket.
  const extra = Math.max(0, cards.length - CARDS_SHOWN);
  const [first, setFirst] = useState(0);
  const shownFrom = Math.min(first, extra);
  const bringUp = (i: number) => setFirst(Math.min(i, Math.max(shownFrom, i - CARDS_SHOWN + 1)));
  const [lit, setLit] = useState<string | null>(null);
  if (spotlight && spotlight !== lit) {
    const i = cards.findIndex((c) => cardKey(c) === spotlight);
    if (i >= 0) {
      setLit(spotlight);
      bringUp(i);
    }
  }
  // While a card is dragged to another place: which one, and the order so far.
  const [carry, setCarry] = useState<{ key: string; order: string[] } | null>(null);
  const carriedOrder = useRef<string[]>([]);
  const lift = (key: string) => {
    carriedOrder.current = cards.map(cardKey);
    setCarry({ key, order: carriedOrder.current });
  };
  const move = (key: string, slot: number) => {
    const order = carriedOrder.current.filter((k) => k !== key);
    order.splice(slot, 0, key);
    carriedOrder.current = order;
    setCarry({ key, order });
    setFirst((f) => Math.min(slot, Math.max(Math.min(f, extra), slot - CARDS_SHOWN + 1)));
  };
  const drop = () => {
    const order = carriedOrder.current;
    if (order.length === cards.length && order.some((k, i) => k !== cardKey(cards[i]))) setOrder(name, order);
    setCarry(null);
  };

  // Tapping anywhere else on the page puts back what was taken out.
  const body = useRef<ComponentRef<typeof View>>(null);
  useOutsidePress(body, out !== null, () => setOut(null));

  const scrolled = useSharedValue(0);
  useEffect(() => {
    scrolled.set(withTiming((extra - shownFrom) * step, { duration: 320, easing: Easing.out(Easing.cubic) }));
  }, [scrolled, extra, shownFrom, step]);

  // 0 = closed, 1 = open.
  const turn = useSharedValue(0);
  const press = useSharedValue(0);
  const setWallet = (next: boolean) => {
    setOut(null);
    setOpen(next);
    turn.set(withTiming(next ? 1 : 0, TURN));
  };

  const at = (u: Box) => ({ left: u.left * unit, top: u.top * unit, width: u.width * unit, height: u.height * unit });
  const leftHalf = at({ left: 0, top: 0, width: HALF, height: H });
  const rightHalf = at({ left: HALF, top: 0, width: HALF, height: H });

  // Closed, the card side sits in the middle; opening moves the fold there instead.
  const room = useAnimatedStyle(() => ({ height: H * unit * interpolate(turn.get(), [0, 1], [CLOSED_SCALE, 1]) }));
  const stage = useAnimatedStyle(() => {
    const scale = interpolate(turn.get(), [0, 1], [CLOSED_SCALE, 1]);
    return {
      transform: [
        { translateX: -(HALF / 2) * scale * unit * (1 - turn.get()) },
        { translateY: ((scale - 1) * H * unit) / 2 },
        { scale: scale - 0.03 * press.get() },
      ],
    };
  });
  // The cover turns on the fold. Past halfway you see its other side: the picture.
  const cover = useAnimatedStyle(() => ({
    opacity: turn.get() < 0.5 ? 1 : 0,
    transform: [{ perspective: PERSPECTIVE }, { rotateY: `${-180 * turn.get()}deg` }],
  }));
  const inside = useAnimatedStyle(() => ({
    opacity: turn.get() < 0.5 ? 0 : 1,
    transform: [{ perspective: PERSPECTIVE }, { rotateY: `${180 - 180 * turn.get()}deg` }],
  }));
  // It catches less light as it turns away.
  const shade = useAnimatedStyle(() => ({ opacity: 0.6 * Math.sin(Math.PI * turn.get()) }));
  const cardSideShade = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - turn.get()) }));

  const amount = peso(rolling);
  const eyeLabel = hidden ? 'Show amounts' : 'Hide amounts';
  const eye = (
    <Animated.View key={hidden ? 'off' : 'on'} entering={ZoomIn.duration(220)}>
      <Icon name={hidden ? Icons.eyeOff : Icons.eye} size={16} color="#FFF3E0" />
    </Animated.View>
  );

  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <Animated.View
        ref={body}
        pointerEvents="box-none"
        style={[styles.room, unit > 0 ? room : styles.unmeasured]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {unit > 0 ? (
          <Animated.View pointerEvents="box-none" style={[{ width, height: H * unit }, stage]}>
            {/* The leather that bends at the fold. */}
            <View
              pointerEvents="none"
              style={[styles.layer, { backgroundColor: spine }, at({ left: HALF - 10, top: 4, width: 20, height: H - 8 })]}
            />
            {/* The card side: leather, cards, then the pocket in front of them. */}
            <View
              pointerEvents={open ? 'auto' : 'none'}
              style={[styles.layer, styles.rightPiece, styles.shadow, rightHalf]}>
              <Pressable accessible={false} focusable={false} onPress={() => setWallet(false)} style={styles.fill}>
                <Image source={hide.base} style={styles.fill} contentFit="fill" />
              </Pressable>
            </View>
            {cards.map((card, i) => {
              const key = cardKey(card);
              const slot = carry ? carry.order.indexOf(key) : i;
              const behind = cards.length - 1 - slot;
              return (
                <PocketCard
                  key={key}
                  card={card}
                  unit={unit}
                  top={POCKET_TOP - step * (behind + 1)}
                  step={step}
                  behind={behind}
                  count={cards.length}
                  scrolled={scrolled}
                  scrollEnd={extra * step}
                  onScrolled={(sunk) => setFirst(extra - sunk)}
                  onFocus={() => bringUp(slot)}
                  carried={carry?.key === key}
                  onLift={() => lift(key)}
                  onMove={(to) => move(key, to)}
                  onDrop={drop}
                  usable={open}
                  tucked={hidden || !open}
                  // On opening they rise one by one, once the cover is out of the way.
                  wait={!open ? 0 : hidden ? Math.min(behind, 5) * 70 : 480 + Math.min(i, 5) * 90}
                  out={out === key}
                  onOut={() => setOut(key)}
                  onBack={() => setOut(null)}
                />
              );
            })}
            <View
              pointerEvents={open ? 'box-none' : 'none'}
              aria-hidden={!open}
              accessibilityElementsHidden={!open}
              importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
              style={[styles.layer, styles.over, at({ left: HALF, top: POCKET_TOP - 40, width: HALF, height: 330 })]}>
              <Image source={hide.pocket} pointerEvents="none" style={StyleSheet.absoluteFill} contentFit="fill" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close the wallet"
                focusable={open}
                onPress={() => setWallet(false)}
                style={[styles.layer, styles.pocket, { top: 48 * unit }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={eyeLabel}
                focusable={open}
                hitSlop={8}
                onPress={toggle}
                style={({ pressed }) => [
                  styles.eye,
                  { top: 134 * unit - 15, left: 500 * unit - 15 },
                  pressed && styles.pressed,
                ]}>
                {eye}
              </Pressable>
            </View>
            <Animated.View
              pointerEvents="none"
              style={[styles.layer, styles.over, styles.rightPiece, { backgroundColor: dark }, rightHalf, cardSideShade]}
            />

            {/* The picture side, which is the inside of the cover. */}
            <Animated.View
              pointerEvents={open ? 'auto' : 'none'}
              aria-hidden={!open}
              accessibilityElementsHidden={!open}
              importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
              style={[styles.layer, styles.over, styles.leftPiece, styles.shadow, styles.hingeRight, leftHalf, inside]}>
              <View style={[styles.layer, styles.slot, at(WINDOW)]}>
                {out === PHOTO ? null : <Photo photo={photo} />}
                <Image source={SHEEN} pointerEvents="none" style={StyleSheet.absoluteFill} contentFit="fill" />
              </View>
              <Image source={hide.photo} pointerEvents="none" style={StyleSheet.absoluteFill} contentFit="fill" />
              <Pressable
                accessible={false}
                focusable={false}
                onPress={() => setWallet(false)}
                style={StyleSheet.absoluteFill}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Your picture"
                accessibilityHint="Takes the picture out to look at it"
                focusable={open}
                onPress={() => setOut(PHOTO)}
                style={[styles.layer, at(WINDOW)]}
              />
              <Animated.View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, styles.leftPiece, { backgroundColor: dark }, shade]}
              />
            </Animated.View>

            {/* The cover. */}
            <Animated.View
              pointerEvents={open ? 'none' : 'auto'}
              aria-hidden={open}
              accessibilityElementsHidden={open}
              importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
              style={[styles.layer, styles.over, styles.rightPiece, styles.shadow, styles.hingeLeft, rightHalf, cover]}>
              <Image source={hide.cover} style={StyleSheet.absoluteFill} contentFit="fill" />
              <Pressable
                accessibilityRole="button"
                aria-expanded={open}
                accessibilityLabel={`${caption}, ${amount}, ${cards.length} cards inside`}
                accessibilityHint="Opens the wallet"
                focusable={!open}
                onPress={() => setWallet(true)}
                onPressIn={() => press.set(withTiming(1, { duration: 90 }))}
                onPressOut={() => press.set(withSpring(0, { damping: 12 }))}
                style={StyleSheet.absoluteFill}>
                <View pointerEvents="none" style={[styles.layer, styles.front, { top: 150 * unit, height: 480 * unit }]}>
                  <ThemedText style={styles.frontCaption} numberOfLines={1}>
                    {caption}
                  </ThemedText>
                  <Animated.View key={hidden ? 'hidden' : 'shown'} entering={FadeIn.duration(300)}>
                    <ThemedText style={[styles.frontTotal, totalSize(amount)]} numberOfLines={1}>
                      {amount}
                    </ThemedText>
                  </Animated.View>
                  <View style={styles.frontCards}>
                    <View style={styles.miniCards}>
                      {cards.slice(0, 5).map((card, i) => (
                        <View
                          key={cardKey(card)}
                          style={[
                            styles.miniCard,
                            { marginLeft: i ? -11 : 0, transform: [{ rotate: `${(i - 1) * 7}deg` }] },
                          ]}>
                          <Image source={CARD[card.finish].source} style={styles.fill} contentFit="cover" />
                        </View>
                      ))}
                    </View>
                    <ThemedText style={styles.frontCaption} numberOfLines={1}>
                      {cards.length} cards
                    </ThemedText>
                  </View>
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={eyeLabel}
                focusable={!open}
                hitSlop={8}
                onPress={toggle}
                style={({ pressed }) => [styles.eye, { top: 62 * unit, right: 62 * unit }, pressed && styles.pressed]}>
                {eye}
              </Pressable>
              <Animated.View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, styles.rightPiece, { backgroundColor: dark }, shade]}
              />
            </Animated.View>

            {out !== null ? (
              <Pressable
                accessibilityLabel="Put it back"
                onPress={() => setOut(null)}
                style={[StyleSheet.absoluteFill, styles.behind]}>
                <Animated.View entering={FadeIn.duration(250)} style={[StyleSheet.absoluteFill, styles.dim]} />
              </Pressable>
            ) : null}
            <LiftedPhoto photo={photo} unit={unit} shown={out === PHOTO} onBack={() => setOut(null)} />
          </Animated.View>
        ) : null}
      </Animated.View>
      {open && extra > 0 && !hidden ? (
        <View style={styles.pager}>
          <PagerButton label="Cards above" icon="up" disabled={shownFrom === 0} onPress={() => setFirst(shownFrom - 1)} />
          <ThemedText type="footnote" themeColor="textSecondary">
            Cards {shownFrom + 1}–{shownFrom + CARDS_SHOWN} of {cards.length} · swipe to see more
          </ThemedText>
          <PagerButton
            label="Cards below"
            icon="down"
            disabled={shownFrom === extra}
            onPress={() => setFirst(shownFrom + 1)}
          />
        </View>
      ) : null}
      {open && cards.length > 1 && !hidden ? (
        <ThemedText type="caption" themeColor="textSecondary" style={styles.tip}>
          Hold a card, then drag it to move it
        </ThemedText>
      ) : null}
      <View style={styles.hints}>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => setWallet(!open)}
          style={({ pressed }) => pressed && styles.pressed}>
          <ThemedText type="footnote" themeColor="textSecondary">
            {open ? 'Close wallet' : 'Tap the wallet to open it'}
          </ThemedText>
        </Pressable>
        {open && onAdd ? (
          <Animated.View entering={FadeIn.delay(500)}>
            <Pressable
              accessibilityRole="button"
              hitSlop={6}
              onPress={onAdd}
              style={({ pressed }) => [styles.add, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
              <Icon name={Icons.add} size={16} color={theme.tint} />
              <ThemedText type="footnote" style={[styles.addLabel, { color: theme.tint }]}>
                Add card
              </ThemedText>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const PHOTO = 'photo:';
const cardKey = (card: WalletCard) => card.id ?? card.label;

/** Puts cards in the user's order. Ones they haven't moved yet, like new ones, go in front. */
function arrange(cards: WalletCard[], order: string[] | undefined) {
  if (!order) return cards;
  const place = (card: WalletCard) => {
    const i = order.indexOf(cardKey(card));
    return i < 0 ? order.length : i;
  };
  return [...cards].sort((a, b) => place(a) - place(b));
}

function PagerButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: 'up' | 'down';
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pagerButton,
        { backgroundColor: theme.fill, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}>
      <Icon
        name={icon === 'up' ? { ios: 'chevron.up', md: 'keyboard_arrow_up' } : { ios: 'chevron.down', md: 'keyboard_arrow_down' }}
        size={18}
        color={theme.text}
      />
    </Pressable>
  );
}

/** Longer totals get smaller letters, so they stay inside the stitches. */
function totalSize(text: string) {
  const fontSize = text.length <= 7 ? 27 : text.length <= 9 ? 23 : text.length <= 11 ? 19 : 16;
  return { fontSize, lineHeight: fontSize * 1.3 };
}

const CORNER = 19;
const FOLD_CORNER = 4;

const styles = StyleSheet.create({
  wrap: { gap: Spacing.three },
  room: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  unmeasured: { aspectRatio: W / H / CLOSED_SCALE },
  layer: { position: 'absolute' },
  fill: { flex: 1 },
  leftPiece: {
    borderTopLeftRadius: CORNER,
    borderBottomLeftRadius: CORNER,
    borderTopRightRadius: FOLD_CORNER,
    borderBottomRightRadius: FOLD_CORNER,
  },
  rightPiece: {
    borderTopLeftRadius: FOLD_CORNER,
    borderBottomLeftRadius: FOLD_CORNER,
    borderTopRightRadius: CORNER,
    borderBottomRightRadius: CORNER,
  },
  shadow: { boxShadow: '0px 10px 24px rgba(0,0,0,0.34)' },
  hingeLeft: { transformOrigin: 'left center' },
  hingeRight: { transformOrigin: 'right center' },
  slot: { backgroundColor: '#0B1210', overflow: 'hidden' },
  pocket: { left: 0, right: 0, bottom: 0 },
  over: { zIndex: LAYER.pocket },
  behind: { zIndex: LAYER.behindOut },
  dim: { backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: CORNER },
  eye: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(4,18,12,0.42)',
  },
  pressed: { opacity: 0.6 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  pagerButton: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tip: { textAlign: 'center', marginTop: -Spacing.two },
  hints: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14 },
  addLabel: { fontWeight: 600 },

  front: { left: '9%', right: '12%', alignItems: 'center', justifyContent: 'center', gap: 2 },
  frontCaption: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: 500,
    color: '#FFEBD0',
    textShadowColor: 'rgba(4,18,12,0.85)',
    textShadowRadius: 3,
    textShadowOffset: { width: 0, height: 1 },
  },
  frontTotal: {
    fontWeight: 700,
    letterSpacing: -0.4,
    color: '#FFF8EC',
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(4,18,12,0.75)',
    textShadowRadius: 5,
    textShadowOffset: { width: 0, height: 1 },
  },
  frontCards: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14 },
  miniCards: { flexDirection: 'row' },
  miniCard: {
    width: 24,
    height: 16,
    borderRadius: 2.5,
    overflow: 'hidden',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.5)',
  },
});
