import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, Row, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatShort, todayKey } from '@/lib/dates';
import { computePayout } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso } from '@/lib/money';
import { shareText } from '@/lib/share';
import { useAppStore, useSettings } from '@/store/app-store';

/** Payout: what each member gets back, in proportion to their deposits. */
export function PayoutSummary() {
  const theme = useTheme();
  const settings = useSettings();
  const { members, deposits, loans, payments } = useAppStore();
  const today = todayKey();

  const { rows, summary } = useMemo(
    () => computePayout(members, deposits, loans, payments, today),
    [members, deposits, loans, payments, today],
  );
  const totalPayout = rows.reduce((s, r) => s + Math.max(0, r.payout), 0);

  const share = () => {
    const lines = [
      `${settings.name}: Payout`,
      `As of ${formatShort(today)}`,
      '',
      `Total deposits: ${formatPeso(summary.totalDeposits)}`,
      `Interest & fines earned: ${formatPeso(summary.earningsCollected)}`,
      '',
      ...rows.map(
        (r) =>
          `${r.member.name}: ${r.payout < 0 ? `owes ${formatPeso(-r.payout)}` : formatPeso(r.payout)} ` +
          `(deposits ${formatPeso(r.deposited)} + ${formatPeso(r.earnings)}` +
          (r.ownLoanBalance > 0 ? ` − loan ${formatPeso(r.ownLoanBalance)}` : '') +
          ')',
      ),
    ];
    shareText(lines.join('\n'));
  };

  return (
    <>
      <Card style={styles.hero}>
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.upper}>
          Total to pay out · {formatShort(settings.endDate)}
        </ThemedText>
        <ThemedText style={styles.heroAmount}>{formatPeso(totalPayout)}</ThemedText>
        <ThemedText type="subheadline" themeColor="textSecondary">
          Each member gets back their deposits plus a share of the interest and fines, in proportion
          to how much they deposited. Unpaid loans are deducted.
        </ThemedText>
      </Card>

      <Section
        title="Fund"
        footer={
          summary.outstanding > 0
            ? `Borrowers still owe ${formatPeso(summary.outstanding)}. Collect it before payout day so there’s enough cash.`
            : undefined
        }
        footerColor={summary.outstanding > 0 ? theme.orangeText : undefined}>
        <Row title="Total deposits" value={formatPeso(summary.totalDeposits)} />
        <Row title="Interest & fines collected" value={formatPeso(summary.earningsCollected)} valueColor={theme.greenText} />
        <Row
          title="Still to collect"
          subtitle="If every loan is paid in full"
          value={formatPeso(summary.earningsExpected - summary.earningsCollected)}
        />
        <Row title="Cash on hand" value={formatPeso(summary.cashOnHand)} />
      </Section>

      <Section title="Members">
        {rows.length === 0 ? (
          <Row title="No members yet" titleColor={theme.textSecondary} />
        ) : (
          rows.map((r) => (
            <Row
              key={r.member.id}
              title={r.member.name}
              subtitleLines={4}
              subtitle={
                `${formatPeso(r.deposited)} deposits · ${(r.share * 100).toFixed(1)}% share · +${formatPeso(r.earnings)}` +
                (r.ownLoanBalance > 0 ? `\nMinus unpaid loan ${formatPeso(r.ownLoanBalance)}` : '') +
                (r.comakerBalance > 0 ? `\nCo-maker for ${formatPeso(r.comakerBalance)} unpaid` : '') +
                (r.earningsIfAllPaid > r.earnings ? `\nUp to +${formatPeso(r.earningsIfAllPaid)} if all loans are paid` : '')
              }
              // A loan bigger than the member's share means they owe the fund instead.
              value={r.payout < 0 ? `Owes ${formatPeso(-r.payout)}` : formatPeso(r.payout)}
              valueColor={r.payout < 0 ? theme.red : theme.text}
              onPress={() => router.push({ pathname: '/member/[id]', params: { id: r.member.id } })}
            />
          ))
        )}
      </Section>

      <Button variant="tinted" icon={Icons.share} label="Share Payout Summary" onPress={share} />
    </>
  );
}

const styles = StyleSheet.create({
  hero: { gap: Spacing.one, paddingVertical: Spacing.four },
  heroAmount: { fontSize: 44, lineHeight: 52, fontWeight: 700 },
  upper: { textTransform: 'uppercase' },
});
