/**
 * iPhone-style building blocks: grouped inset sections, list rows with
 * chevrons, sheet headers with Cancel / Save, segmented controls…
 * Screens are composed from these so the whole app looks consistent.
 */
import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { SymbolView } from 'expo-symbols';
import { Children, createContext, Fragment, isValidElement, use, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ColorValue,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { GestureDetector, useNativeGesture, type NativeGesture } from 'react-native-gesture-handler';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Backdrop } from '@/components/backdrop';
import { Glass } from '@/components/glass';
import { ThemedText } from '@/components/themed-text';
import { Colors, MaxContentWidth, Radius, Spacing, withAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AndroidSymbol } from '@/lib/icons';
import { formatLong, todayKey } from '@/lib/dates';
import { pageTouched } from '@/lib/page-touch';
import { goBack } from '@/lib/nav';

const HAIRLINE = StyleSheet.hairlineWidth;

/**
 * How cards sit on the background: a soft shadow in light mode, a faint
 * outline in dark mode (shadows don't show on black).
 */
export function useSurface(): ViewStyle {
  const theme = useTheme();
  const dark = theme.background === Colors.dark.background;
  return dark
    ? { backgroundColor: theme.cell, borderWidth: 1, borderColor: theme.separator }
    : {
        backgroundColor: theme.cell,
        boxShadow: `0px 1px 2px ${withAlpha(theme.shadow, 0.06)}, 0px 6px 20px ${withAlpha(theme.shadow, 0.06)}`,
      };
}

// ------------------------------------------------------------------- icons

export interface IconName {
  /** SF Symbol, used on iPhone. */
  ios: SFSymbol;
  /** Material Symbol, used on Android and the web. */
  md: AndroidSymbol;
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: ColorValue }) {
  return (
    <SymbolView
      name={{ ios: name.ios, android: name.md, web: name.md }}
      size={size}
      tintColor={color}
      type="monochrome"
    />
  );
}

// ------------------------------------------------------------------ layout

/** The page's scrolling, so something dragged inside it can make the page hold still. */
export const PageScrollGesture = createContext<NativeGesture | null>(null);

function DragScroll({ children }: { children: ReactNode }) {
  const scroll = useNativeGesture({});
  return (
    <PageScrollGesture value={scroll}>
      <GestureDetector gesture={scroll}>{children}</GestureDetector>
    </PageScrollGesture>
  );
}

/** A page: the picture behind it, optional fixed header, scrollable centred content. */
export function Screen({
  children,
  header,
  edges = ['top'],
  draggable = false,
  scrollRef,
}: {
  children: ReactNode;
  header?: ReactNode;
  edges?: Edge[];
  /** The page has something to drag (the wallet's cards). */
  draggable?: boolean;
  /** To scroll the page from code. */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}) {
  const theme = useTheme();
  // On tabs, leave room at the end for the floating tab bar.
  const tabBar = use(BottomTabBarHeightContext) ?? 0;
  const scroll = (
    <ScrollView
      ref={scrollRef}
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={[styles.scrollContent, { paddingBottom: Spacing.six + tabBar }]}
      keyboardShouldPersistTaps="handled">
      <View style={styles.column}>{children}</View>
    </ScrollView>
  );
  return (
    <SafeAreaView
      edges={edges}
      onTouchEndCapture={(e) => pageTouched(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      style={[styles.flex, { backgroundColor: theme.background }]}>
      <Backdrop />
      {header}
      {draggable ? <DragScroll>{scroll}</DragScroll> : scroll}
    </SafeAreaView>
  );
}

/** Large bold title at the top of a tab, with an optional button on the right. */
export function LargeTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: { icon: IconName; label: string; onPress: () => void };
}) {
  const theme = useTheme();
  return (
    <View style={styles.largeTitle}>
      <View style={styles.flex}>
        {subtitle ? (
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.upper}>
            {subtitle}
          </ThemedText>
        ) : null}
        <ThemedText type="largeTitle" numberOfLines={2}>
          {title}
        </ThemedText>
      </View>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          hitSlop={10}
          onPress={action.onPress}
          style={({ pressed }) => [
            styles.roundButton,
            { backgroundColor: withAlpha(theme.tint, 0.12) },
            pressed && styles.pressed,
          ]}>
          <Icon name={action.icon} size={20} color={theme.tint} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Navigation bar for pushed screens: "‹ Back" on the left, title in the middle. */
export function NavBar({ title, backLabel = 'Back' }: { title?: string; backLabel?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        hitSlop={10}
        onPress={() => goBack('/')}
        style={({ pressed }) => [styles.barSide, styles.backButton, pressed && styles.pressed]}>
        <Icon name={{ ios: 'chevron.left', md: 'chevron_left' }} size={24} color={theme.tint} />
        <ThemedText style={{ color: theme.tint }} numberOfLines={1}>
          {backLabel}
        </ThemedText>
      </Pressable>
      <ThemedText type="headline" numberOfLines={1} style={styles.barTitle}>
        {title ?? ''}
      </ThemedText>
      <View style={styles.barSide} />
    </View>
  );
}

/** Header for forms shown as sheets: Cancel · Title · Save. */
export function SheetHeader({
  title,
  doneLabel = 'Save',
  onDone,
  doneDisabled,
}: {
  title: string;
  doneLabel?: string;
  onDone: () => void;
  doneDisabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, styles.sheetBar, { borderColor: theme.separator }]}>
      <Pressable
        accessibilityRole="button"
        hitSlop={10}
        onPress={() => goBack('/')}
        style={({ pressed }) => [styles.barSide, pressed && styles.pressed]}>
        <ThemedText style={{ color: theme.tint }}>Cancel</ThemedText>
      </Pressable>
      <ThemedText type="headline" numberOfLines={1} style={styles.barTitle}>
        {title}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: doneDisabled }}
        disabled={doneDisabled}
        hitSlop={10}
        onPress={onDone}
        style={({ pressed }) => [styles.barSide, styles.barRight, pressed && styles.pressed]}>
        <ThemedText type="headline" style={{ color: doneDisabled ? theme.textTertiary : theme.tint }}>
          {doneLabel}
        </ThemedText>
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------- sections

/**
 * An inset grouped section, like the ones in iPhone Settings. Rows passed as
 * children are separated by thin inset lines.
 */
export function Section({
  title,
  footer,
  footerColor,
  children,
  style,
}: {
  title?: string;
  footer?: ReactNode;
  footerColor?: ColorValue;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  // Flatten fragments so each real row gets a separator.
  const flatten = (nodes: ReactNode): ReactNode[] =>
    Children.toArray(nodes).flatMap((n) =>
      isValidElement<{ children?: ReactNode }>(n) && n.type === Fragment ? flatten(n.props.children) : [n],
    );
  const rows = flatten(children);
  const surface = useSurface();
  return (
    <View style={[styles.section, style]}>
      {title ? (
        <ThemedText type="footnote" themeColor="textSecondary" style={[styles.sectionTitle, styles.upper]}>
          {title}
        </ThemedText>
      ) : null}
      <View style={[styles.sectionBody, surface]}>
        {rows.map((row, i) => (
          <View key={i}>
            {i > 0 ? <View style={[styles.separator, { backgroundColor: theme.separator }]} /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        typeof footer === 'string' ? (
          <ThemedText
            type="footnote"
            themeColor="textSecondary"
            style={[styles.sectionFooter, footerColor ? { color: footerColor } : null]}>
            {footer}
          </ThemedText>
        ) : (
          <View style={styles.sectionFooter}>{footer}</View>
        )
      ) : null}
    </View>
  );
}

/** A rounded card without row separators, for summaries. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const surface = useSurface();
  return <View style={[styles.card, surface, style]}>{children}</View>;
}

/** Soft tinted rounded square with a coloured symbol. */
export function IconTile({ icon, color }: { icon: IconName; color: string }) {
  return (
    <View style={[styles.iconTile, { backgroundColor: withAlpha(color, 0.15) }]}>
      <Icon name={icon} size={18} color={color} />
    </View>
  );
}

/** One row in a Section. Tappable rows get a chevron automatically. */
export function Row({
  title,
  subtitle,
  value,
  valueColor,
  detail,
  icon,
  badge,
  onPress,
  chevron,
  checked,
  titleColor,
  subtitleLines = 2,
}: {
  title: string;
  subtitle?: string;
  /** Right-hand text, e.g. an amount. */
  value?: string;
  valueColor?: ColorValue;
  /** Small text under the value. */
  detail?: string;
  icon?: { icon: IconName; color: string };
  badge?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  /** Shows a checkmark, for selection lists. */
  checked?: boolean;
  titleColor?: ColorValue;
  subtitleLines?: number;
}) {
  const theme = useTheme();
  const showChevron = chevron ?? (!!onPress && checked === undefined);
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={checked !== undefined ? { selected: checked } : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.cellPressed }]}>
      {icon ? <IconTile icon={icon.icon} color={icon.color} /> : null}
      <View style={styles.rowMiddle}>
        <View style={styles.titleLine}>
          <ThemedText numberOfLines={1} style={[styles.shrink, titleColor ? { color: titleColor } : null]}>
            {title}
          </ThemedText>
          {badge}
        </View>
        {subtitle ? (
          <ThemedText type="subheadline" themeColor="textSecondary" numberOfLines={subtitleLines}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {value || detail ? (
        <View style={styles.rowRight}>
          {value ? (
            <ThemedText style={{ color: valueColor ?? theme.textSecondary }} numberOfLines={1}>
              {value}
            </ThemedText>
          ) : null}
          {detail ? (
            <ThemedText type="footnote" themeColor="textSecondary">
              {detail}
            </ThemedText>
          ) : null}
        </View>
      ) : null}
      {checked ? <Icon name={{ ios: 'checkmark', md: 'check' }} size={20} color={theme.tint} /> : null}
      {showChevron ? (
        <Icon name={{ ios: 'chevron.right', md: 'chevron_right' }} size={18} color={theme.textTertiary} />
      ) : null}
    </Pressable>
  );
}

/** A row that performs an action, shown in blue (or red when destructive). */
export function ActionRow({
  label,
  onPress,
  destructive,
  icon,
  disabled,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  icon?: IconName;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const color = disabled ? theme.textTertiary : destructive ? theme.red : theme.tint;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.cellPressed }]}>
      {icon ? <Icon name={icon} size={22} color={color} /> : null}
      <ThemedText style={{ color }}>{label}</ThemedText>
    </Pressable>
  );
}

// ------------------------------------------------------------------ inputs

/** A form row: label on the left, text input on the right. */
export function Field({
  label,
  error,
  prefix,
  suffix,
  ...input
}: TextInputProps & { label: string; error?: string; prefix?: string; suffix?: string }) {
  const theme = useTheme();
  return (
    <View>
      <View style={styles.row}>
        <ThemedText style={styles.fieldLabel} numberOfLines={2}>
          {label}
        </ThemedText>
        <View style={styles.fieldInputWrap}>
          {prefix ? <ThemedText themeColor={input.value ? 'text' : 'textTertiary'}>{prefix}</ThemedText> : null}
          <TextInput
            placeholderTextColor={theme.textTertiary}
            style={[
              styles.fieldInput,
              { color: theme.text },
              // With a ₱ or unit next to it, size the input to its text so the symbol hugs the number.
              prefix || suffix ? { flex: 0, width: fitWidth(input.value || input.placeholder || '') } : null,
            ]}
            accessibilityLabel={label}
            {...input}
          />
          {suffix ? <ThemedText themeColor="textSecondary">{suffix}</ThemedText> : null}
        </View>
      </View>
      {error ? (
        <ThemedText type="footnote" style={[styles.fieldError, { color: theme.red }]}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** Approximate width of 17pt text, so short inputs can hug their ₱ / unit label. */
function fitWidth(text: string): number {
  // Digits are about 10px wide at 17pt; separators like "." and "," about 5px.
  const narrow = (text.match(/[.,:]/g) ?? []).length;
  return Math.min(220, Math.max(28, (text.length - narrow) * 10.2 + narrow * 5 + 6));
}

/**
 * Glass action buttons with the icon above a short label, like the
 * Message / Call / Mail buttons in the iPhone Contacts app.
 */
export function ActionTiles({
  actions,
}: {
  /** `open`: for a button that shows and hides something on the page. */
  actions: { label: string; icon: IconName; onPress: () => void; primary?: boolean; open?: boolean }[];
}) {
  const theme = useTheme();
  const dark = theme.background === Colors.dark.background;
  return (
    <View style={styles.actionTiles}>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          aria-expanded={a.open}
          onPress={a.onPress}
          style={({ pressed }) => [
            styles.actionTile,
            { boxShadow: `0px 6px 18px ${withAlpha(theme.shadow, dark ? 0.35 : 0.1)}` },
            // No fading here: glass stops being see-through when it's faded.
            pressed && { transform: [{ scale: 0.95 }] },
          ]}>
          {/* Green for the main one, smoky black for the rest. */}
          {a.primary ? (
            <Glass radius={Radius.medium} dark={dark} color={theme.tint} />
          ) : (
            <Glass radius={Radius.medium} dark={dark} color="#080D0B" density={dark ? 0.6 : 0.76} />
          )}
          <Icon name={a.icon} size={22} color={a.primary ? theme.onTint : '#FFFFFF'} />
          <ThemedText type="caption" style={[styles.actionTileLabel, { color: a.primary ? theme.onTint : '#FFFFFF' }]}>
            {a.label}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

/** Date row with a "Today" shortcut. Shows the date in words under the label. */
export function DateField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const theme = useTheme();
  const today = todayKey();
  return (
    <View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <ThemedText>{label}</ThemedText>
          <ThemedText type="footnote" themeColor="textSecondary">
            {formatLong(value) || 'YYYY-MM-DD'}
          </ThemedText>
        </View>
        {value !== today ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange(today)}
            style={({ pressed }) => [styles.pill, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
            <ThemedText type="footnote" style={{ color: theme.tint }}>
              Today
            </ThemedText>
          </Pressable>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={theme.textTertiary}
          maxLength={10}
          accessibilityLabel={label}
          style={[styles.dateInput, { color: theme.text, backgroundColor: theme.fill }]}
        />
      </View>
      {error ? (
        <ThemedText type="footnote" style={[styles.fieldError, { color: theme.red }]}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** iOS segmented control. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.fill }]} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, selected && [styles.segmentSelected, { backgroundColor: theme.fillSelected }]]}>
            <ThemedText
              type="footnote"
              style={[styles.segmentText, selected && styles.segmentTextSelected]}
              numberOfLines={1}>
              {o.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A selection list: one row per item, checkmark on the chosen one. */
export function PickList<T extends { id: string }>({
  title,
  items,
  selectedId,
  onSelect,
  render,
  empty,
  error,
  footer,
}: {
  title: string;
  items: T[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  render: (item: T) => { title: string; subtitle?: string };
  empty: string;
  /** Shown in red under the list. */
  error?: string;
  /** Shown in grey under the list when there's no error. */
  footer?: string;
}) {
  const theme = useTheme();
  return (
    <Section
      title={title}
      footer={error ?? (items.length === 0 ? empty : footer)}
      footerColor={error ? theme.red : undefined}>
      {items.length === 0 ? (
        <Row title="None available" titleColor={theme.textSecondary} />
      ) : (
        items.map((it) => {
          const r = render(it);
          return (
            <Row
              key={it.id}
              title={r.title}
              subtitle={r.subtitle}
              checked={selectedId === it.id}
              onPress={() => onSelect(it.id)}
            />
          );
        })
      )}
    </Section>
  );
}

// ----------------------------------------------------------------- buttons

export function Button({
  label,
  onPress,
  variant = 'filled',
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  /** filled = solid blue; tinted = light blue; destructive = light red. */
  variant?: 'filled' | 'tinted' | 'destructive';
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const colors = {
    filled: { bg: theme.tint, fg: theme.onTint },
    tinted: { bg: withAlpha(theme.tint, 0.12), fg: theme.tint },
    destructive: { bg: withAlpha(theme.red, 0.12), fg: theme.red },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.bg },
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.7 },
        style,
      ]}>
      {icon ? <Icon name={icon} size={20} color={colors.fg} /> : null}
      <ThemedText type="headline" style={{ color: colors.fg }} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

// ---------------------------------------------------------------- displays

export type BadgeTone = 'green' | 'orange' | 'red' | 'gray' | 'blue';

export function Badge({ label, tone }: { label: string; tone: BadgeTone }) {
  const theme = useTheme();
  const color = { green: theme.green, orange: theme.orange, red: theme.red, gray: theme.gray, blue: theme.tint }[tone];
  const text = {
    green: theme.greenText,
    orange: theme.orangeText,
    red: theme.red,
    gray: theme.textSecondary,
    blue: theme.tint,
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: withAlpha(color, 0.15) }]}>
      <ThemedText type="caption" style={[styles.badgeText, { color: text }]}>
        {label}
      </ThemedText>
    </View>
  );
}

export function ProgressBar({ value, color, track }: { value: number; color: ColorValue; track?: ColorValue }) {
  const theme = useTheme();
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={[styles.track, { backgroundColor: track ?? theme.fill }]}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

// ------------------------------------------------------------------ styles

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.5 },
  upper: { textTransform: 'uppercase' },
  scrollContent: { paddingHorizontal: Spacing.three },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: Spacing.four },

  largeTitle: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.three,
    paddingTop: Spacing.three,
    marginBottom: -Spacing.two,
  },
  roundButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },

  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth + Spacing.three * 2,
    alignSelf: 'center',
  },
  sheetBar: { paddingHorizontal: Spacing.three, minHeight: 56, borderBottomWidth: HAIRLINE },
  barSide: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  barRight: { justifyContent: 'flex-end' },
  barTitle: { flex: 2, textAlign: 'center' },
  backButton: { gap: 0, marginLeft: -4 },

  section: { gap: Spacing.two },
  sectionTitle: { paddingHorizontal: Spacing.three },
  sectionBody: { borderRadius: Radius.medium, overflow: 'hidden' },
  sectionFooter: { paddingHorizontal: Spacing.three },
  separator: { height: HAIRLINE, marginLeft: Spacing.three },
  card: { borderRadius: Radius.medium, padding: Spacing.three, gap: Spacing.two },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
  },
  rowMiddle: { flex: 1, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  rowRight: { alignItems: 'flex-end', gap: 1, maxWidth: '55%' },
  iconTile: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  fieldLabel: { maxWidth: '50%' },
  fieldInputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  fieldInput: { flex: 1, fontSize: 17, textAlign: 'right', paddingVertical: 0, minHeight: 22 },
  fieldError: { paddingHorizontal: Spacing.three, paddingBottom: 10, marginTop: -4 },
  dateInput: {
    fontSize: 17,
    borderRadius: Radius.small,
    paddingHorizontal: 10,
    paddingVertical: 6,
    width: 124,
    textAlign: 'center',
  },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },

  segmented: { flexDirection: 'row', borderRadius: 12, padding: 3 },
  segment: { flex: 1, borderRadius: 9, paddingVertical: 7, paddingHorizontal: 4, alignItems: 'center' },
  segmentSelected: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentText: { fontWeight: 500 },
  segmentTextSelected: { fontWeight: 600 },

  button: {
    flexDirection: 'row',
    gap: Spacing.two,
    minHeight: 50,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionTiles: { flexDirection: 'row', gap: Spacing.two },
  actionTile: {
    flex: 1,
    borderRadius: Radius.medium,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
  },
  actionTileLabel: { fontWeight: 600, textAlign: 'center' },

  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontWeight: 600 },

  track: { height: 6, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
});
