import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { FoldingWallet } from '@/components/folding-wallet';
import { GroupFundSection } from '@/components/group-fund-section';
import { MoneyCardForm } from '@/components/money-card-form';
import { MoneyFlow } from '@/components/money-flow';
import { MyLoanRow } from '@/components/my-loan-row';
import { RequestForm } from '@/components/request-form';
import { SavingForm } from '@/components/saving-form';
import { ThemedText } from '@/components/themed-text';
import { SyncNotice } from '@/components/sync-notice';
import { ActionTiles, Badge, LargeTitle, Row, Screen, Section, type IconName } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import type { WalletCard } from '@/constants/wallet-cards';
import { useMyFund } from '@/hooks/use-my-fund';
import { usePanel } from '@/hooks/use-panel';
import { useTheme } from '@/hooks/use-theme';
import { formatDue, formatRelative, todayKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { isOverdue, loanPaid, loanRemaining, personalSummary } from '@/lib/personal';
import { useAmounts } from '@/store/amounts-store';
import { useAuth } from '@/store/auth-store';
import { usePersonal } from '@/store/personal-store';
import { useWalletPhoto } from '@/store/wallet-photo';

/** The forms that open on this page: a wallet card, savings in or out, or a request to the admin. */
type Panel = 'card' | 'in' | 'out' | 'deposit' | 'payment' | 'loan';

const DONE: Record<Panel, string> = {
  card: 'Card saved',
  in: 'Added to your savings',
  out: 'Withdrawn from your savings',
  deposit: 'Deposit sent to the admin',
  payment: 'Payment request sent',
  loan: 'Loan request sent',
};

/** The signed-in user's own money: their part of the group fund, plus savings and loans they track privately. */
export default function PersonalFund() {
  const theme = useTheme();
  const { peso } = useAmounts();
  const { user, isAdmin } = useAuth();
  const personal = usePersonal();
  const fund = useMyFund();
  const { photo } = useWalletPhoto();
  // Set for clients whose account is linked to a fund member.
  const mine = isAdmin ? null : fund.status;
  const { goal, savings, loans, repayments, cards } = personal;
  const today = todayKey();
  const summary = personalSummary(personal);
  const firstName = (user?.name ?? '').split(' ')[0];

  // Unpaid loans first (soonest due on top), then paid ones.
  const sortedLoans = useMemo(
    () =>
      [...loans].sort((a, b) => {
        const ra = loanRemaining(a, repayments) > 0 ? 0 : 1;
        const rb = loanRemaining(b, repayments) > 0 ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || b.date.localeCompare(a.date);
      }),
    [loans, repayments],
  );

  const personalActivity = useMemo(() => {
    const lender = (loanId: string) => loans.find((l) => l.id === loanId)?.lender ?? 'Loan';
    return [
      ...savings.map((s) => ({
        key: `s-${s.id}`,
        date: s.date,
        createdAt: s.createdAt,
        title: s.kind === 'in' ? 'Added to savings' : 'Withdrew from savings',
        subtitle: [formatRelative(s.date, today), s.note].filter(Boolean).join(' · '),
        amount: s.kind === 'in' ? s.amount : -s.amount,
        sign: s.kind === 'in',
        positive: s.kind === 'in',
        onPress: () => router.push({ pathname: '/personal/saving', params: { id: s.id } }),
      })),
      ...repayments.map((r) => ({
        key: `r-${r.id}`,
        date: r.date,
        createdAt: r.createdAt,
        title: `Paid ${lender(r.loanId)}`,
        subtitle: [formatRelative(r.date, today), r.note].filter(Boolean).join(' · '),
        amount: r.amount,
        sign: false,
        positive: false,
        onPress: () =>
          router.push({
            pathname: '/personal/repay',
            params: { loanId: r.loanId, id: r.id },
          }),
      })),
      ...loans.map((l) => ({
        key: `l-${l.id}`,
        date: l.date,
        createdAt: l.createdAt,
        title: `Borrowed from ${l.lender}`,
        subtitle: formatRelative(l.date, today),
        amount: l.amount,
        sign: false,
        positive: false,
        onPress: () =>
          router.push({
            pathname: '/personal/loan/[id]',
            params: { id: l.id },
          }),
      })),
    ];
  }, [savings, repayments, loans, today]);

  // What the admin recorded for them in the group fund (read-only here).
  const fundRow = (key: string, title: string, date: string, createdAt: string, amount: number, positive: boolean) => ({
    key,
    date,
    createdAt,
    title,
    subtitle: `${formatRelative(date, today)} · ${fund.settings.name}`,
    amount,
    sign: positive,
    positive,
    onPress: undefined,
  });
  const activity = [
    ...personalActivity,
    ...(mine
      ? [
          ...fund.deposits.map((d) => fundRow(`fd-${d.id}`, 'Fund deposit', d.date, d.createdAt, d.amount, true)),
          ...fund.payments.map((p) => fundRow(`fp-${p.id}`, 'Loan payment', p.date, p.createdAt, p.amount, false)),
          ...fund.loans.map(({ loan: l }) =>
            fundRow(`fl-${l.id}`, 'Loan released', l.releaseDate, l.createdAt, l.principal, false),
          ),
        ]
      : []),
  ]
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
    .slice(0, 10);

  const owed = summary.owed + (mine ? fund.owed : 0);
  // One form at a time, just above My Loans. Opening one scrolls down to it.
  const { panel, done, page, onLayout, show, close, toggle, finish } = usePanel<Panel>();
  // The wallet card being changed (undefined for a new one), and the one saved last.
  const [editing, setEditing] = useState<string>();
  const [savedCard, setSavedCard] = useState<string | null>(null);
  const editCard = (id?: string) => {
    setEditing(id);
    setSavedCard(null);
    show('card');
  };
  const kept = cards.reduce((sum, c) => sum + c.amount, 0);
  const tile = (what: Panel, label: string, icon: IconName) => ({
    label,
    icon,
    // The open one is filled in; with none open, that's the first button.
    primary: panel ? panel === what : what === 'in',
    open: panel === what,
    onPress: () => toggle(what),
  });

  const progress = goal > 0 ? Math.max(0, summary.saved) / goal : 0;

  return (
    <Screen draggable scrollRef={page}>
      <LargeTitle title="My Fund" subtitle={firstName ? `Hi, ${firstName}` : undefined} />

      <SyncNotice />

      {/* The cover counts savings only, not fund deposits or loans. */}
      <FoldingWallet
        name="mine"
        leather="forest"
        total={summary.saved}
        caption="Total savings"
        photo={photo}
        onAdd={() => editCard()}
        spotlight={savedCard}
        cards={[
          {
            label: 'Loans to pay',
            amount: owed,
            icon: Icons.loans,
            finish: 'steel',
            rows: mine
              ? [
                  { label: 'From the group fund', value: peso(fund.owed) },
                  summary.owed > 0
                    ? { label: 'From others', value: peso(summary.owed) }
                    : { label: 'Unpaid loans', value: String(fund.loans.filter((x) => !x.status.fullyPaid).length) },
                  { label: 'Savings minus loans', value: peso(summary.saved - owed) },
                ]
              : [
                  { label: 'Borrowed in total', value: peso(loans.reduce((sum, l) => sum + l.amount, 0)) },
                  { label: 'Paid so far', value: peso(loans.reduce((sum, l) => sum + loanPaid(l, repayments), 0)) },
                  { label: 'Unpaid loans', value: String(summary.activeLoans) },
                ],
            action: { label: 'Request a loan', onPress: () => show('loan') },
          },
          mine
            ? {
                label: 'Fund deposits',
                amount: mine.deposited,
                icon: Icons.deposit,
                finish: 'green',
                rows: [
                  { label: 'Status', value: mine.behind > 0 ? `Behind by ${peso(mine.behind)}` : 'Up to date' },
                  { label: 'Deposits made', value: String(fund.deposits.length) },
                  { label: 'Each deposit', value: peso(fund.member?.depositAmount ?? 0) },
                ],
                action: { label: 'Make a deposit', onPress: () => show('deposit') },
              }
            : {
                label: 'Savings minus loans',
                amount: summary.net,
                icon: Icons.savings,
                finish: 'green',
                rows: [
                  { label: 'My savings', value: peso(summary.saved) },
                  { label: 'Loans to pay', value: peso(-summary.owed) },
                  { label: 'What’s left', value: peso(summary.net) },
                ],
              },
          {
            label: 'My savings',
            amount: summary.saved,
            icon: Icons.savings,
            finish: 'gold',
            rows: [
              { label: 'Savings goal', value: goal > 0 ? peso(goal) : 'Not set' },
              { label: 'Saved', value: goal > 0 ? `${Math.min(100, Math.floor(progress * 100))}%` : '–' },
              { label: 'Still to save', value: goal > 0 ? peso(Math.max(0, goal - summary.saved)) : '–' },
            ],
            action: { label: goal > 0 ? 'Change goal' : 'Set a goal', onPress: () => router.push('/personal/goal') },
          },
          ...cards.map(
            (c): WalletCard => ({
              id: c.id,
              label: c.name,
              amount: c.amount,
              icon: Icons.wallet,
              finish: c.finish,
              rows: [
                { label: 'Updated', value: formatRelative(todayKey(new Date(c.updatedAt)), today) },
                { label: 'All my added cards', value: peso(kept) },
              ],
              action: { label: 'Edit card', onPress: () => editCard(c.id) },
            }),
          ),
        ]}
      />
      {panel === 'card' ? (
        <View onLayout={onLayout}>
          <MoneyCardForm
            key={editing ?? 'new'}
            id={editing}
            onSaved={(id) => {
              setSavedCard(id);
              finish(null);
              // Back up to the wallet, to see the card go in.
              page.current?.scrollTo({ y: 0, animated: true });
            }}
            onClose={close}
          />
        </View>
      ) : null}

      <Animated.View entering={FadeInDown.delay(250)} style={styles.tiles}>
        <ActionTiles
          actions={[
            tile('in', 'Add savings', Icons.moneyIn),
            tile('out', 'Withdraw', Icons.moneyOut),
            ...(isAdmin ? [tile('loan', 'Request a loan', Icons.borrowed)] : []),
          ]}
        />
        {/* Clients ask and the admin records, so these only send requests. */}
        {mine ? (
          <>
            <ActionTiles
              actions={[
                tile('deposit', 'Deposit SF', Icons.deposit),
                ...(fund.owed > 0 ? [tile('payment', 'Request payment', Icons.payment)] : []),
                tile('loan', 'Request a loan', Icons.borrowed),
              ]}
            />
            <ThemedText type="footnote" themeColor="textSecondary" style={styles.note}>
              These go to the admin of {fund.settings.name}, who checks them first.
            </ThemedText>
          </>
        ) : null}
      </Animated.View>

      {isAdmin ? null : <GroupFundSection onDeposit={() => show('deposit')} />}

      <Animated.View entering={FadeInDown.delay(350)}>
        <MoneyFlow
          entries={savings.map((s) => ({ date: s.date, amount: s.amount, kind: s.kind }))}
          inLabel="Saved"
          outLabel="Withdrawn"
        />
      </Animated.View>

      {panel && panel !== 'card' ? (
        <View onLayout={onLayout}>
          {panel === 'in' || panel === 'out' ? (
            <SavingForm key={panel} startAs={panel} onSaved={() => finish(panel)} onClose={close} />
          ) : (
            <RequestForm
              key={panel}
              kind={panel}
              onSent={(sent) => finish(sent ? panel : null)}
              onClose={close}
            />
          )}
        </View>
      ) : null}
      {done ? (
        <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOut}>
          <Section>
            <Row
              icon={{ icon: { ios: 'checkmark', md: 'check' }, color: theme.green }}
              title={DONE[done]}
              subtitle={
                done === 'in' || done === 'out'
                  ? undefined
                  : isAdmin
                    ? 'It’s waiting in Loans, under Requests'
                    : 'You’ll see the answer under My Requests'
              }
            />
          </Section>
        </Animated.View>
      ) : null}

      {/* Loans from outside the fund can't be added any more; ones recorded earlier still show. */}
      {mine || sortedLoans.length > 0 ? (
        <Section title="My Loans">
          {mine
            ? fund.loans.map(({ loan, status }) => (
                <MyLoanRow key={loan.id} loan={loan} status={status} title={fund.settings.name} />
              ))
            : null}
          {sortedLoans.length === 0 ? (
            mine && fund.loans.length > 0 ? null : (
              <Row title="No loans" titleColor={theme.textSecondary} />
            )
          ) : (
            sortedLoans.map((l) => {
              const remaining = loanRemaining(l, repayments);
              const overdue = isOverdue(l, repayments, today);
              return (
                <Row
                  key={l.id}
                  title={l.lender}
                  subtitle={
                    remaining === 0
                      ? `Paid ${peso(l.amount)}`
                      : `Paid ${peso(loanPaid(l, repayments))} of ${peso(l.amount)}` +
                        (l.dueDate ? ` · due ${formatDue(l.dueDate, today)}` : '')
                  }
                  value={remaining > 0 ? peso(remaining) : undefined}
                  valueColor={overdue ? theme.red : theme.text}
                  badge={
                    remaining === 0 ? (
                      <Badge label="Paid" tone="green" />
                    ) : overdue ? (
                      <Badge label="Late" tone="red" />
                    ) : undefined
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/personal/loan/[id]',
                      params: { id: l.id },
                    })
                  }
                />
              );
            })
          )}
        </Section>
      ) : null}

      <Section
        title="Recent Activity"
        footer={
          mine
            ? 'Only you can see the savings you add yourself. The admin records your fund deposits and loans.'
            : 'Only you can see your personal fund. It’s separate from the group fund.'
        }>
        {activity.length === 0 ? (
          <Row title="Nothing recorded yet" titleColor={theme.textSecondary} />
        ) : (
          activity.map((a) => (
            <Row
              key={a.key}
              title={a.title}
              subtitle={a.subtitle}
              value={peso(a.amount, { sign: a.sign })}
              valueColor={a.positive ? theme.greenText : theme.text}
              onPress={a.onPress}
              chevron={false}
            />
          ))
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { gap: Spacing.two },
  note: { textAlign: 'center' },
});
