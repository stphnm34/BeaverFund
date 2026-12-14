import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Card, Icon, Segmented, type IconName } from '@/components/ui';
import { Spacing, withAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addDays, fromKey, todayKey, type DayKey } from '@/lib/dates';
import type { Centavos } from '@/lib/money';
import { useAmounts } from '@/store/amounts-store';

type Period = 'today' | 'week' | 'month';
const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
];

export interface FlowEntry {
  date: DayKey;
  amount: Centavos;
  kind: 'in' | 'out';
}

/** First day of the period. Weeks start on Sunday. */
function periodStart(period: Period, today: DayKey): DayKey {
  if (period === 'today') return today;
  return period === 'week' ? addDays(today, -fromKey(today).getDay()) : `${today.slice(0, 8)}01`;
}

/** Money in and out for today, this week or this month. */
export function MoneyFlow({ entries, inLabel, outLabel }: { entries: FlowEntry[]; inLabel: string; outLabel: string }) {
  const theme = useTheme();
  const { peso, hidden } = useAmounts();
  const [period, setPeriod] = useState<Period>('month');
  const today = todayKey();
  const from = periodStart(period, today);
  const total = (kind: FlowEntry['kind']) =>
    entries.reduce((sum, e) => (e.kind === kind && e.date >= from && e.date <= today ? sum + e.amount : sum), 0);
  const moneyIn = total('in');
  const moneyOut = total('out');
  const net = moneyIn - moneyOut;
  const empty = moneyIn === 0 && moneyOut === 0;

  const note = empty
    ? 'No money moved yet.'
    : hidden
      ? 'Amounts are hidden.'
      : net === 0
        ? 'Same amount in and out.'
        : net > 0
          ? `${peso(net)} more came in than went out.`
          : `${peso(-net)} more went out than came in.`;

  return (
    <Card style={styles.card}>
      <Segmented options={PERIODS} value={period} onChange={setPeriod} />
      <View style={styles.figures}>
        <Figure icon={{ ios: 'arrow.down.left', md: 'south_west' }} color={theme.green} label={inLabel} value={peso(moneyIn)} />
        <Figure icon={{ ios: 'arrow.up.right', md: 'north_east' }} color={theme.orange} label={outLabel} value={peso(moneyOut)} />
      </View>
      <View style={styles.bar}>
        {empty || hidden ? (
          <View style={[styles.part, { flex: 1, backgroundColor: theme.fill }]} />
        ) : (
          <>
            <BarPart share={moneyIn / (moneyIn + moneyOut)} color={theme.green} />
            <BarPart share={moneyOut / (moneyIn + moneyOut)} color={theme.orange} />
          </>
        )}
      </View>
      <ThemedText type="footnote" themeColor="textSecondary">
        {note}
      </ThemedText>
    </Card>
  );
}

/** One side of the bar; grows or shrinks when the period changes. */
function BarPart({ share, color }: { share: number; color: string }) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.set(withTiming(share, { duration: 600 }));
  }, [width, share]);
  const grow = useAnimatedStyle(() => ({ flexGrow: width.get(), minWidth: width.get() > 0 ? 8 : 0 }));
  return <Animated.View style={[styles.barPart, { backgroundColor: color }, grow]} />;
}

function Figure({ icon, color, label, value }: { icon: IconName; color: string; label: string; value: string }) {
  return (
    <View style={styles.figure}>
      <View style={[styles.figureIcon, { backgroundColor: withAlpha(color, 0.16) }]}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View style={styles.figureWords}>
        <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1}>
          {label}
        </ThemedText>
        <ThemedText type="headline" numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three },
  figures: { flexDirection: 'row', gap: Spacing.three },
  figure: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  figureIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  figureWords: { flex: 1 },
  bar: { flexDirection: 'row', height: 8, gap: 3 },
  barPart: { borderRadius: 4, flexBasis: 0 },
  part: { borderRadius: 4, minWidth: 8 },
});
