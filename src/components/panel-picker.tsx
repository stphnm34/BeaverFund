import { Pressable, StyleSheet, View } from 'react-native';

import { Glass } from '@/components/glass';
import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface PanelOption<T extends string> {
  value: T;
  label: string;
  count: number;
  /** The money this panel stands for, and what it means. */
  amount: string;
  caption: string;
  icon: IconName;
  /** The glass while it's picked; dark enough for white text. */
  color: string;
}

/** Glass panels side by side; tapping one picks it. The others stay smoky black. */
export function PanelPicker<T extends string>({
  options,
  value,
  onChange,
}: {
  options: PanelOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const dark = useTheme() === Colors.dark;
  return (
    <View style={styles.row}>
      {options.map((o) => {
        const picked = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityLabel={`${o.label}, ${o.count}, ${o.amount} ${o.caption}`}
            aria-pressed={picked}
            accessibilityState={{ selected: picked }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => [styles.panel, pressed && styles.pressed]}>
            <Glass
              radius={Radius.medium}
              dark={dark}
              color={picked ? o.color : '#080D0B'}
              density={picked ? 0.9 : dark ? 0.6 : 0.76}
            />
            <View style={styles.head}>
              <Icon name={o.icon} size={18} color="#FFFFFF" />
              <ThemedText type="subheadline" style={styles.label} numberOfLines={1}>
                {o.label}
              </ThemedText>
              <ThemedText type="subheadline" style={styles.label}>
                {o.count}
              </ThemedText>
            </View>
            <ThemedText type="headline" style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
              {o.amount}
            </ThemedText>
            <ThemedText type="caption" style={styles.caption} numberOfLines={1}>
              {o.caption}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two },
  panel: { flex: 1, borderRadius: Radius.medium, padding: 14, gap: 2 },
  pressed: { transform: [{ scale: 0.97 }] },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  label: { color: '#FFFFFF', fontWeight: 600, flexShrink: 1 },
  amount: { color: '#FFFFFF' },
  caption: { color: 'rgba(255,255,255,0.85)' },
});
