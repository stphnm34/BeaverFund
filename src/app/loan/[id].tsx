import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  ActionRow,
  ActionTiles,
  Badge,
  Card,
  NavBar,
  ProgressBar,
  Row,
  Screen,
  Section,
  type BadgeTone,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { formatDue, formatRelative, formatShort, todayKey } from '@/lib/dates';
import { formatRate, loanStatus, type InstallmentStatus } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso } from '@/lib/money';
import { goBack } from '@/lib/nav';
import { shareText } from '@/lib/share';
import { borrowerName, byNewest, memberName, useAppStore, useSettings } from '@/store/app-store';

const STATUS_BADGE: Record<InstallmentStatus, { label: string; tone: BadgeTone }> = {
  paid: { label: 'Paid', tone: 'green' },
  partial: { label: 'Partly paid', tone: 'orange' },
  overdue: { label: 'Late', tone: 'red' },
  'due-today': { label: 'Due today', tone: 'orange' },
  upcoming: { label: 'Upcoming', tone: 'gray' },
};

export default function LoanDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const settings = useSettings();
  const { members, loans, payments, remove } = useAppStore();
  const today = todayKey();
  const loan = loans.find((l) => l.id === id);

  const status = useMemo(() => (loan ? loanStatus(loan, payments, today) : null), [loan, payments, today]);
  const myPayments = useMemo(
    () => (loan ? byNewest(payments.filter((p) => p.loanId === loan.id)) : []),
    [loan, payments],
  );

  if (!loan || !status) {
    return (
      <Screen header={<NavBar title="Loan" />}>
        <ThemedText themeColor="textSecondary">This loan no longer exists.</ThemedText>
      </Screen>
    );
  }

  const name = borrowerName(members, loan);
  const comaker = loan.borrower.kind === 'outsider' ? memberName(members, loan.borrower.comakerId) : null;
  const grandTotal = status.totalDue + status.fines;
  const finedCount = status.installments.filter((i) => i.fined).length;
  const late = status.overdueCount > 0;

  const share = () => {
    const lines = [
      settings.name,
      `Loan of ${name}`,
      `As of ${formatShort(today)}`,
      '',
      `Borrowed: ${formatPeso(loan.principal)} on ${formatShort(loan.releaseDate)}`,
      `Interest: ${formatPeso(status.interest)} (${formatRate(loan.interestRateBps)}/month × ${loan.months})`,
    ];
    if (status.fines > 0) lines.push(`Late fines: ${formatPeso(status.fines)}`);
    lines.push(`Total: ${formatPeso(grandTotal)}`, `Paid: ${formatPeso(status.paid)}`);
    lines.push(`Remaining: ${formatPeso(status.remaining)}`);
    if (status.next) {
      lines.push(
        `Next payment: ${formatPeso(status.next.amount - status.next.covered)} due ${formatShort(status.next.dueDate)}`,
      );
    }
    if (status.fullyPaid) lines.push('Paid in full ✅ Thank you!');
    shareText(lines.join('\n'));
  };

  const onDelete = async () => {
    if (await confirmAction('Delete this loan?', 'Only do this if it was entered by mistake.', 'Delete')) {
      remove('loans', loan.id);
      goBack('/loans');
    }
  };

  return (
    <Screen header={<NavBar title="Loan" />}>
      <View style={styles.headerBlock}>
        <View style={styles.nameLine}>
          <ThemedText type="title1" style={styles.shrink}>
            {name}
          </ThemedText>
          {status.fullyPaid ? (
            <Badge label="Paid" tone="green" />
          ) : late ? (
            <Badge label={`${status.overdueCount} late`} tone="red" />
          ) : null}
        </View>
        <ThemedText type="subheadline" themeColor="textSecondary">
          {comaker ? `Non-member · co-maker ${comaker}` : 'Member loan'} · released {formatShort(loan.releaseDate)}
        </ThemedText>
      </View>

      <Card style={styles.hero}>
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.upper}>
          {status.fullyPaid ? 'Paid in full' : 'Left to pay'}
        </ThemedText>
        <ThemedText style={[styles.heroAmount, { color: late ? theme.red : theme.text }]}>
          {formatPeso(status.fullyPaid ? grandTotal : status.remaining)}
        </ThemedText>
        <ProgressBar
          value={grandTotal > 0 ? status.paid / grandTotal : 0}
          color={status.fullyPaid ? theme.green : theme.tint}
        />
        <ThemedText type="subheadline" themeColor="textSecondary">
          {formatPeso(status.paid)} of {formatPeso(grandTotal)} paid
        </ThemedText>
        {status.next && !status.fullyPaid ? (
          <ThemedText type="subheadline" style={{ color: late ? theme.red : theme.text }}>
            Next payment {formatPeso(status.next.amount - status.next.covered)},{' '}
            {status.next.dueDate < today
              ? `late since ${formatShort(status.next.dueDate)}`
              : `due ${formatDue(status.next.dueDate, today)}`}
          </ThemedText>
        ) : null}
      </Card>

      <ActionTiles
        actions={[
          ...(!status.fullyPaid
            ? [
                {
                  label: 'Record Payment',
                  icon: Icons.payment,
                  primary: true,
                  onPress: () => router.push({ pathname: '/payment', params: { loanId: loan.id } }),
                },
              ]
            : []),
          { label: 'Share', icon: Icons.share, onPress: share },
        ]}
      />

      <Section title="Breakdown" footer={loan.note ? `Note: ${loan.note}` : undefined}>
        <Row title="Amount borrowed" value={formatPeso(loan.principal)} />
        <Row
          title={`Interest (${formatRate(loan.interestRateBps)} × ${loan.months} mo)`}
          value={formatPeso(status.interest)}
        />
        {status.fines > 0 ? (
          <Row
            title={`Late fines (${finedCount} × ${formatPeso(loan.lateFine)})`}
            value={formatPeso(status.fines)}
            valueColor={theme.red}
          />
        ) : null}
        <Row title="Total" value={formatPeso(grandTotal)} valueColor={theme.text} />
        <Row title="Paid so far" value={formatPeso(status.paid)} valueColor={theme.greenText} />
        <Row title="Remaining" value={formatPeso(status.remaining)} valueColor={theme.text} />
      </Section>

      <Section title="Payment Schedule">
        {status.installments.map((inst) => (
          <Row
            key={inst.number}
            title={`${formatShort(inst.dueDate)}`}
            subtitle={
              inst.covered > 0 && inst.covered < inst.amount
                ? `${formatPeso(inst.covered)} of ${formatPeso(inst.amount)} paid`
                : inst.fined
                  ? `Late fine ${formatPeso(loan.lateFine)}`
                  : `Payment ${inst.number} of ${status.installments.length}`
            }
            badge={<Badge {...STATUS_BADGE[inst.status]} />}
            value={formatPeso(inst.amount)}
            valueColor={theme.text}
          />
        ))}
      </Section>

      <Section title="Payments Received">
        {myPayments.length === 0 ? (
          <Row title="No payments yet" titleColor={theme.textSecondary} />
        ) : (
          myPayments.map((p) => (
            <Row
              key={p.id}
              title={formatPeso(p.amount)}
              subtitle={p.note || undefined}
              value={formatRelative(p.date, today)}
              onPress={() => router.push({ pathname: '/payment', params: { id: p.id } })}
            />
          ))
        )}
      </Section>

      {myPayments.length === 0 ? (
        <Section footer="Only delete a loan that was entered by mistake.">
          <ActionRow label="Delete Loan" destructive icon={Icons.trash} onPress={onDelete} />
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerBlock: { gap: 2, paddingTop: Spacing.two },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  shrink: { flexShrink: 1 },
  hero: { gap: Spacing.two, paddingVertical: Spacing.four },
  heroAmount: { fontSize: 44, lineHeight: 52, fontWeight: 700 },
  upper: { textTransform: 'uppercase' },
});
