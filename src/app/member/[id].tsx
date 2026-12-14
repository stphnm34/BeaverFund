import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { LoanRow } from '@/components/loan-row';
import { ThemedText } from '@/components/themed-text';
import { ActionTiles, Card, NavBar, Row, Screen, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatRelative, formatShort, todayKey } from '@/lib/dates';
import { computePayout, loanStatus, memberStatus } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso } from '@/lib/money';
import { shareText } from '@/lib/share';
import { byNewest, useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

export default function MemberDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const settings = useSettings();
  const { members, deposits, loans, payments } = useAppStore();
  const { accounts } = useAuth();
  const today = todayKey();
  const member = members.find((m) => m.id === id);
  const login = accounts.find((a) => a.role === 'client' && a.memberId === id);

  const data = useMemo(() => {
    if (!member) return null;
    const status = memberStatus(member, deposits, settings, today);
    const payout = computePayout(members, deposits, loans, payments, today).rows.find(
      (r) => r.member.id === member.id,
    )!;
    const myDeposits = byNewest(deposits.filter((d) => d.memberId === member.id));
    const withStatus = (filter: (l: (typeof loans)[number]) => boolean) =>
      loans.filter(filter).map((loan) => ({ loan, status: loanStatus(loan, payments, today) }));
    const ownLoans = withStatus((l) => l.borrower.kind === 'member' && l.borrower.memberId === member.id);
    const comakerLoans = withStatus((l) => l.borrower.kind === 'outsider' && l.borrower.comakerId === member.id);
    return { status, payout, myDeposits, ownLoans, comakerLoans };
  }, [member, members, deposits, loans, payments, settings, today]);

  if (!member || !data) {
    return (
      <Screen header={<NavBar title="Member" backLabel="Members" />}>
        <ThemedText themeColor="textSecondary">This member no longer exists.</ThemedText>
      </Screen>
    );
  }
  const { status, payout, myDeposits, ownLoans, comakerLoans } = data;
  const owes = payout.payout < 0;

  const share = () => {
    const lines = [
      settings.name,
      `Member: ${member.name}`,
      `As of ${formatShort(today)}`,
      '',
      `Total deposits: ${formatPeso(status.deposited)}`,
      status.behind > 0 ? `Behind by: ${formatPeso(status.behind)}` : 'Deposits: up to date ✅',
    ];
    for (const { status: s } of ownLoans.filter((l) => !l.status.fullyPaid)) {
      lines.push(`Loan balance: ${formatPeso(s.remaining)}`);
      if (s.next)
        lines.push(`Next payment: ${formatPeso(s.next.amount - s.next.covered)} due ${formatShort(s.next.dueDate)}`);
    }
    lines.push(
      owes
        ? `Still owed to the fund after payout: ${formatPeso(-payout.payout)}`
        : `Estimated payout so far: ${formatPeso(payout.payout)}`,
    );
    shareText(lines.join('\n'));
  };

  return (
    <Screen header={<NavBar backLabel="Members" />}>
      {/* Contact-card style header */}
      <View style={styles.profile}>
        <View style={[styles.avatar, { backgroundColor: theme.gray }]}>
          <ThemedText style={styles.avatarText}>{initials(member.name)}</ThemedText>
        </View>
        <ThemedText type="title1" style={styles.center}>
          {member.name}
        </ThemedText>
        {member.phone ? (
          <ThemedText type="subheadline" themeColor="textSecondary">
            {member.phone}
          </ThemedText>
        ) : null}
      </View>

      <ActionTiles
        actions={[
          {
            label: 'Deposit',
            icon: Icons.deposit,
            primary: true,
            onPress: () => router.push({ pathname: '/deposit', params: { memberId: member.id } }),
          },
          {
            label: 'Loan',
            icon: Icons.newLoan,
            onPress: () => router.push({ pathname: '/loan/new', params: { memberId: member.id } }),
          },
          { label: 'Share', icon: Icons.share, onPress: share },
        ]}
      />

      <Section title="Deposits">
        <Row title="Total deposited" value={formatPeso(status.deposited)} valueColor={theme.text} />
        <Row title="Expected by today" value={formatPeso(status.expected)} />
        <Row
          title="Status"
          value={status.behind > 0 ? `Behind by ${formatPeso(status.behind)}` : 'Up to date'}
          valueColor={status.behind > 0 ? theme.orangeText : theme.greenText}
        />
        <Row title="Amount per deposit" value={formatPeso(member.depositAmount)} />
      </Section>

      <Card style={styles.payoutCard}>
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.upper}>
          {owes ? 'Owes the fund after payout' : 'Estimated payout so far'}
        </ThemedText>
        <ThemedText style={[styles.payoutAmount, { color: owes ? theme.red : theme.greenText }]}>
          {formatPeso(Math.abs(payout.payout))}
        </ThemedText>
        <ThemedText type="subheadline" themeColor="textSecondary">
          {formatPeso(payout.deposited)} deposits + {formatPeso(payout.earnings)} share of earnings (
          {(payout.share * 100).toFixed(1)}%)
          {payout.ownLoanBalance > 0 ? ` − ${formatPeso(payout.ownLoanBalance)} unpaid loan` : ''}
        </ThemedText>
        {payout.comakerBalance > 0 ? (
          <ThemedText type="subheadline" style={{ color: theme.orangeText }}>
            Co-maker for {formatPeso(payout.comakerBalance)} of unpaid outsider loans.
          </ThemedText>
        ) : null}
      </Card>

      {ownLoans.length > 0 ? (
        <Section title="Loans">
          {ownLoans.map(({ loan, status: s }) => (
            <LoanRow key={loan.id} loan={loan} status={s} members={members} />
          ))}
        </Section>
      ) : null}

      {comakerLoans.length > 0 ? (
        <Section title="Co-maker For">
          {comakerLoans.map(({ loan, status: s }) => (
            <LoanRow key={loan.id} loan={loan} status={s} members={members} />
          ))}
        </Section>
      ) : null}

      <Section title="Deposit History">
        {myDeposits.length === 0 ? (
          <Row title="No deposits yet" titleColor={theme.textSecondary} />
        ) : (
          myDeposits.map((d) => (
            <Row
              key={d.id}
              title={formatPeso(d.amount)}
              subtitle={d.note || undefined}
              value={formatRelative(d.date, today)}
              onPress={() => router.push({ pathname: '/deposit', params: { id: d.id } })}
            />
          ))
        )}
      </Section>

      <Section
        title="Login"
        footer={
          login
            ? 'This member signs in with their own client account.'
            : 'Give this member a client account so they can see their own deposits and send requests.'
        }>
        {login ? (
          <Row
            icon={{ icon: Icons.person, color: theme.tint }}
            title={`@${login.username}`}
            subtitle="Client account"
            onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: login.id } })}
          />
        ) : (
          <Row
            icon={{ icon: Icons.addPerson, color: theme.green }}
            title="Create Login"
            titleColor={theme.tint}
            onPress={() => router.push({ pathname: '/accounts/new', params: { memberId: member.id } })}
          />
        )}
      </Section>

      <Section>
        <Row
          title="Edit Member Details"
          titleColor={theme.tint}
          onPress={() => router.push({ pathname: '/member/edit', params: { id: member.id } })}
        />
      </Section>
    </Screen>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

const styles = StyleSheet.create({
  profile: { alignItems: 'center', gap: Spacing.one, paddingTop: Spacing.two },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  avatarText: { color: '#FFFFFF', fontSize: 32, lineHeight: 38, fontWeight: 600 },
  center: { textAlign: 'center' },
  upper: { textTransform: 'uppercase' },
  payoutCard: { gap: Spacing.one },
  payoutAmount: { fontSize: 34, lineHeight: 41, fontWeight: 700 },
});
