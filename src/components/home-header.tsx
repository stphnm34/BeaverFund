import { Pressable, StyleSheet, View } from 'react-native';

import { Logo } from '@/components/logo';
import { ThemedText } from '@/components/themed-text';
import { Icon, useSurface, type IconName } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

function greeting(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

/** The logo, then "Good evening, Ron." with round buttons on the right. */
export function HomeHeader({
  name,
  subtitle,
  actions,
}: {
  name: string;
  subtitle: string;
  actions: { icon: IconName; label: string; count?: number; onPress: () => void }[];
}) {
  const theme = useTheme();
  const surface = useSurface();
  return (
    <View style={styles.header}>
      <View style={styles.bar}>
        <View style={styles.brand}>
          <Logo size={32} />
          <ThemedText type="headline">BeaverFund</ThemedText>
        </View>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            accessibilityRole="button"
            accessibilityLabel={a.count ? `${a.label}, ${a.count} waiting` : a.label}
            onPress={a.onPress}
            style={({ pressed }) => [styles.button, surface, pressed && styles.pressed]}>
            <Icon name={a.icon} size={21} color={theme.text} />
            {a.count ? (
              <View style={[styles.count, { backgroundColor: theme.red, borderColor: theme.background }]}>
                <ThemedText style={styles.countText}>{a.count > 9 ? '9+' : a.count}</ThemedText>
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>
      <ThemedText type="title1" style={styles.greeting} numberOfLines={3}>
        {name ? `${greeting()}, ${name}.` : `${greeting()}.`}
      </ThemedText>
      <ThemedText type="subheadline" themeColor="textSecondary" numberOfLines={2}>
        {subtitle}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2, paddingTop: Spacing.three },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: Spacing.two },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  greeting: { fontSize: 24, lineHeight: 33, fontWeight: 600, letterSpacing: -0.6 },
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  count: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { color: '#FFFFFF', fontSize: 10, lineHeight: 13, fontWeight: 700 },
});
