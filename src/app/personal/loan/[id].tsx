import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ActionTiles, Badge, Card, NavBar, ProgressBar, Row, Screen, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDue, formatLong, formatRelative, todayKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { formatPeso } from '@/lib/money';
import { isOverdue, loanPaid, loanRemaining } from '@/lib/personal';
import { byNewest } from '@/store/app-store';
import { usePersonal } from '@/store/personal-store';

/** One personal loan: what's left to pay and the repayments made. */
export default function PersonalLoanDetail() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loans, repayments } = usePersonal();
  const loan = loans.find((l) => l.id === id);
  const today = todayKey();

  if (!loan) {
    return (
      <Screen header={<NavBar title="Loan" backLabel="My Fund" />}>
        <Section>
          <Row title="This loan no longer exists" titleColor={theme.textSecondary} />
        </Section>
      </Screen>
    );
  }

  const paid = loanPaid(loan, repayments);
  const remaining = loanRemaining(loan, repayments);
  const overdue = isOverdue(loan, repayments, today);
  const mine = byNewest(repayments.filter((r) => r.loanId === loan.id));

  return (
    <Screen header={<NavBar title={loan.lender} backLabel="My Fund" />}>
      <Card style={styles.hero}>
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.upper}>
          {remaining > 0 ? 'Left to Pay' : 'Fully Paid'}
        </ThemedText>
        <ThemedText style={[styles.amount, overdue ? { color: theme.red } : null]} adjustsFontSizeToFit numberOfLines={1}>
          {formatPeso(remaining > 0 ? remaining : loan.amount)}
        </ThemedText>
        <ProgressBar value={loan.amount ? paid / loan.amount : 0} color={remaining > 0 ? theme.wood : theme.green} />
        <ThemedText type="subheadline" themeColor="textSecondary">
          Paid {formatPeso(paid)} of {formatPeso(loan.amount)}
          {loan.dueDate && remaining > 0 ? ` · due ${formatDue(loan.dueDate, today)}` : ''}
        </ThemedText>
      </Card>

      <ActionTiles
        actions={[
          ...(remaining > 0
            ? [
                {
                  label: 'Pay',
                  icon: Icons.payment,
                  primary: true,
                  onPress: () => router.push({ pathname: '/personal/repay', params: { loanId: loan.id } }),
                },
              ]
            : []),
          {
            label: 'Edit',
            icon: Icons.edit,
            onPress: () => router.push({ pathname: '/personal/loan/edit', params: { id: loan.id } }),
          },
        ]}
      />

      <Section title="Details">
        <Row title="Borrowed from" value={loan.lender} />
        <Row title="Date borrowed" value={formatLong(loan.date)} />
        <Row
          title="Due date"
          value={loan.dueDate ? formatLong(loan.dueDate) : 'None'}
          badge={overdue ? <Badge label="Late" tone="red" /> : remaining === 0 ? <Badge label="Paid" tone="green" /> : undefined}
        />
        {loan.note ? <Row title="Note" subtitle={loan.note} /> : null}
      </Section>

      <Section title="Repayments">
        {mine.length === 0 ? (
          <Row title="No repayments yet" titleColor={theme.textSecondary} />
        ) : (
          mine.map((r) => (
            <Row
              key={r.id}
              title={formatPeso(r.amount)}
              subtitle={[formatRelative(r.date, today), r.note].filter(Boolean).join(' · ')}
              onPress={() => router.push({ pathname: '/personal/repay', params: { loanId: loan.id, id: r.id } })}
            />
          ))
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: Spacing.two, paddingVertical: Spacing.four },
  amount: { fontSize: 40, lineHeight: 48, fontWeight: 700, letterSpacing: -0.5 },
  upper: { textTransform: 'uppercase' },
});
