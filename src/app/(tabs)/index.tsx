import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { DepositForm } from '@/components/deposit-form';
import { FoldingWallet } from '@/components/folding-wallet';
import { InlinePanel } from '@/components/form-frame';
import { HomeHeader } from '@/components/home-header';
import { LoanForm } from '@/components/loan-form';
import { LoansDue } from '@/components/loans-due';
import { Logo } from '@/components/logo';
import { MoneyFlow, type FlowEntry } from '@/components/money-flow';
import { PaymentForm } from '@/components/payment-form';
import { PayoutSummary } from '@/components/payout-summary';
import { SyncNotice } from '@/components/sync-notice';
import { ThemedText } from '@/components/themed-text';
import { ActionTiles, Row, Screen, Section, type IconName } from '@/components/ui';
import { usePanel } from '@/hooks/use-panel';
import { useTheme } from '@/hooks/use-theme';
import { diffDays, formatRelative, todayKey } from '@/lib/dates';
import { formatRate, fundSummary, memberStatus } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import type { Loan } from '@/lib/types';

import { useAmounts } from '@/store/amounts-store';
import { borrowerName, memberName, useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';
import { useWalletPhoto } from '@/store/wallet-photo';

/** What the admin's four buttons open on this page. */
type Panel = 'deposit' | 'payment' | 'loan' | 'payout';

const DONE: Record<Panel, string> = {
  deposit: 'Deposit saved',
  payment: 'Payment saved',
  loan: 'Loan created',
  payout: '',
};

interface ActivityItem {
  key: string;
  date: string;
  createdAt: string;
  title: string;
  subtitle: string;
  amount: number;
  positive: boolean;
  onPress?: () => void;
}

export default function FundHome() {
  const theme = useTheme();
  const { peso } = useAmounts();
  const settings = useSettings();
  const { photo } = useWalletPhoto();
  const { members, deposits, loans, payments, requests } = useAppStore();
  // Everyone sees the fund-wide totals and recent activity. Only the admin sees
  // names and can open records; clients see who as "You" or "A member".
  // A client's own records and requests are on My Fund.
  const { isAdmin, user } = useAuth();
  const myMemberId = user?.memberId;
  const today = todayKey();

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  const summary = useMemo(() => fundSummary(deposits, loans, payments, today), [deposits, loans, payments, today]);
  const behindCount = useMemo(
    () => members.filter((m) => memberStatus(m, deposits, settings, today).behind > 0).length,
    [members, deposits, settings, today],
  );

  const activity = useMemo(() => {
    // Admin: the person's name, and the row opens the record.
    // Client: the kind of change as the title, "You" or "A member" as who, read-only.
    const memberWho = (memberId: string) =>
      isAdmin ? memberName(members, memberId) : memberId === myMemberId ? 'You' : 'A member';
    const loanWho = (loan: Loan) =>
      isAdmin
        ? borrowerName(members, loan)
        : loan.borrower.kind === 'member' && loan.borrower.memberId === myMemberId
          ? 'You'
          : loan.borrower.kind === 'member'
            ? 'A member'
            : 'A non-member';
    const row = (kind: string, who: string, date: string) =>
      isAdmin
        ? { title: who, subtitle: `${kind} · ${formatRelative(date, today)}` }
        : { title: kind, subtitle: `${who} · ${formatRelative(date, today)}` };

    const items: ActivityItem[] = [
      ...deposits.map((d) => ({
        key: `d-${d.id}`,
        date: d.date,
        createdAt: d.createdAt,
        ...row('Deposit', memberWho(d.memberId), d.date),
        amount: d.amount,
        positive: true,
        onPress: isAdmin ? () => router.push({ pathname: '/deposit', params: { id: d.id } }) : undefined,
      })),
      ...payments.map((p) => {
        const loan = loans.find((l) => l.id === p.loanId);
        return {
          key: `p-${p.id}`,
          date: p.date,
          createdAt: p.createdAt,
          ...row('Loan payment', loan ? loanWho(loan) : 'A member', p.date),
          amount: p.amount,
          positive: true,
          onPress: isAdmin ? () => router.push({ pathname: '/payment', params: { id: p.id } }) : undefined,
        };
      }),
      ...loans.map((l) => ({
        key: `l-${l.id}`,
        date: l.releaseDate,
        createdAt: l.createdAt,
        ...row('Loan released', loanWho(l), l.releaseDate),
        amount: -l.principal,
        positive: false,
        onPress: isAdmin ? () => router.push({ pathname: '/loan/[id]', params: { id: l.id } }) : undefined,
      })),
    ];
    return items
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
      .slice(0, 8);
  }, [deposits, payments, loans, members, today, isAdmin, myMemberId]);

  const flow: FlowEntry[] = [
    ...deposits.map((d) => ({ date: d.date, amount: d.amount, kind: 'in' as const })),
    ...payments.map((p) => ({ date: p.date, amount: p.amount, kind: 'in' as const })),
    ...loans.map((l) => ({ date: l.releaseDate, amount: l.principal, kind: 'out' as const })),
  ];

  const lastDeposit = deposits.reduce((latest, d) => (d.date > latest ? d.date : latest), '');
  const daysToPayout = diffDays(today, settings.endDate);

  // Scrolled to a form, the buttons just above it stay in view.
  const { panel, done, page, onLayout, close, toggle, finish } = usePanel<Panel>(100);
  const [newLoan, setNewLoan] = useState('');
  const tile = (what: Panel, label: string, icon: IconName) => ({
    label,
    icon,
    // The open one is filled in; with none open, that's the first button.
    primary: panel ? panel === what : what === 'deposit',
    open: panel === what,
    onPress: () => toggle(what),
  });

  return (
    <Screen draggable scrollRef={page}>
      <HomeHeader
        name={(user?.name ?? '').split(' ')[0]}
        subtitle={
          !isAdmin
            ? settings.name
            : daysToPayout > 0
              ? `${settings.name} · payout in ${daysToPayout} ${daysToPayout === 1 ? 'day' : 'days'}`
              : `${settings.name} · payout day`
        }
        actions={[
          ...(isAdmin
            ? [{ icon: Icons.bell, label: 'Requests', count: pendingCount, onPress: () => router.push('/requests') }]
            : []),
          { icon: Icons.user, label: 'Settings', onPress: () => router.push('/settings') },
        ]}
      />

      <SyncNotice />

      {/* The total is the money the treasurer should be holding. */}
      <FoldingWallet
        name="fund"
        leather="cognac"
        total={summary.cashOnHand}
        caption="Cash on hand"
        photo={photo}
        cards={[
          {
            label: 'Interest',
            amount: formatRate(settings.interestRateBps),
            icon: Icons.percent,
            finish: 'gold',
            rows: [
              { label: 'Earned so far', value: peso(summary.interestCollected) },
              { label: 'Once every loan is paid', value: peso(summary.interestExpected) },
              { label: 'Interest for new loans', value: `${formatRate(settings.interestRateBps)} a month` },
            ],
          },
          {
            label: 'Owed by borrowers',
            amount: summary.outstanding,
            icon: Icons.loans,
            finish: 'steel',
            rows: [
              { label: 'Lent out in total', value: peso(summary.totalLent) },
              { label: 'Paid back so far', value: peso(summary.totalCollected) },
              {
                label: 'Active loans',
                value: `${summary.activeLoans}${summary.overdueLoans ? ` (${summary.overdueLoans} late)` : ''}`,
              },
            ],
            action: isAdmin ? { label: 'See loans', onPress: () => router.push('/loans') } : undefined,
          },
          {
            label: 'Total deposits',
            amount: summary.totalDeposits,
            icon: Icons.savings,
            finish: 'green',
            rows: [
              { label: 'Members', value: String(members.length) },
              { label: 'Number of deposits', value: String(deposits.length) },
              { label: 'Last deposit', value: lastDeposit ? formatRelative(lastDeposit, today) : 'None yet' },
            ],
            action: isAdmin ? { label: 'See members', onPress: () => router.push('/members') } : undefined,
          },
          {
            label: 'Cash on hand',
            amount: summary.cashOnHand,
            icon: Icons.wallet,
            finish: 'blue',
            rows: [
              { label: 'Deposits', value: peso(summary.totalDeposits) },
              { label: 'Paid back on loans', value: `+ ${peso(summary.totalCollected)}` },
              { label: 'Lent out', value: `− ${peso(summary.totalLent)}` },
            ],
          },
        ]}
      />

      {isAdmin ? (
        <Animated.View entering={FadeInDown.delay(250)}>
          <ActionTiles
            actions={[
              tile('deposit', 'Deposit', Icons.deposit),
              tile('payment', 'Payment', Icons.payment),
              tile('loan', 'New loan', Icons.newLoan),
              tile('payout', 'Payout', Icons.payout),
            ]}
          />
        </Animated.View>
      ) : null}

      {isAdmin && panel ? (
        <View key={panel} onLayout={onLayout}>
          {panel === 'deposit' ? (
            <DepositForm onSaved={() => finish('deposit')} onClose={close} />
          ) : panel === 'payment' ? (
            <PaymentForm onSaved={() => finish('payment')} onClose={close} />
          ) : panel === 'loan' ? (
            <LoanForm
              onCreated={(id) => {
                setNewLoan(id);
                finish('loan');
              }}
              onClose={close}
            />
          ) : (
            <InlinePanel title="Payout" onClose={close}>
              <PayoutSummary />
            </InlinePanel>
          )}
        </View>
      ) : null}
      {done ? (
        <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOut}>
          <Section>
            <Row
              icon={{ icon: { ios: 'checkmark', md: 'check' }, color: theme.green }}
              title={DONE[done]}
              subtitle={done === 'loan' ? 'Tap to see its payment dates' : undefined}
              onPress={
                done === 'loan' ? () => router.push({ pathname: '/loan/[id]', params: { id: newLoan } }) : undefined
              }
            />
          </Section>
        </Animated.View>
      ) : null}

      {isAdmin ? <LoansDue /> : null}

      <Animated.View entering={FadeInDown.delay(350)}>
        <MoneyFlow entries={flow} inLabel="Money in" outLabel="Loaned out" />
      </Animated.View>

      {isAdmin && behindCount > 0 ? (
        <Section title="Needs Attention">
          <Row
            icon={{ icon: Icons.clock, color: theme.orange }}
            title={`${behindCount} ${behindCount === 1 ? 'member is' : 'members are'} behind`}
            subtitle="Missed one or more deposits"
            onPress={() => router.push('/members')}
          />
        </Section>
      ) : null}

      <Section
        title="Recent Activity"
        footer={isAdmin ? undefined : 'The latest changes to the fund. Your own full history is on My Fund.'}>
        {activity.length === 0 ? (
          isAdmin && members.length === 0 ? (
            <Row
              icon={{ icon: Icons.addPerson, color: theme.tint }}
              title="Add Your First Member"
              subtitle="Then record their first deposit"
              onPress={() => router.push('/member/edit')}
            />
          ) : (
            <Row title="No activity yet" titleColor={theme.textSecondary} />
          )
        ) : (
          activity.map((a) => (
            <Row
              key={a.key}
              title={a.title}
              subtitle={a.subtitle}
              value={peso(a.amount, { sign: true })}
              valueColor={a.positive ? theme.greenText : theme.text}
              onPress={a.onPress}
              chevron={false}
            />
          ))
        )}
      </Section>

      <View style={styles.footer}>
        <Logo size={18} />
        <ThemedText type="caption" themeColor="textTertiary">
          BeaverFund · synced to the cloud
        </ThemedText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
