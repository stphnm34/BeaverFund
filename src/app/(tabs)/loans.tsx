import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { LoanRow } from '@/components/loan-row';
import { PanelPicker } from '@/components/panel-picker';
import { RequestRow } from '@/components/request-row';
import { SyncNotice } from '@/components/sync-notice';
import { LargeTitle, Row, Screen, Section, Segmented } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { todayKey } from '@/lib/dates';
import { loanStatus } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso } from '@/lib/money';
import { useAppStore } from '@/store/app-store';

type Tab = 'active' | 'requests' | 'paid';

const newLoan = () => router.push('/loan/new');
const requestLoan = () => router.push({ pathname: '/request', params: { kind: 'loan' } });
const showTab = (tab: Tab) => router.setParams({ tab });

/** Admin only: every loan, and the loan requests to approve. (?tab=… opens one of the lists.) */
export default function Loans() {
  const theme = useTheme();
  const { members, loans, payments, requests } = useAppStore();
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const tab: Tab = params.tab === 'requests' || params.tab === 'paid' ? params.tab : 'active';
  const today = todayKey();

  const rows = useMemo(
    () =>
      loans
        .map((loan) => ({ loan, status: loanStatus(loan, payments, today) }))
        // Late loans first, then by next due date.
        .sort(
          (a, b) =>
            b.status.overdueCount - a.status.overdueCount ||
            (a.status.next?.dueDate ?? '').localeCompare(b.status.next?.dueDate ?? '') ||
            b.loan.releaseDate.localeCompare(a.loan.releaseDate),
        ),
    [loans, payments, today],
  );
  const active = rows.filter((r) => !r.status.fullyPaid);
  const paid = rows.filter((r) => r.status.fullyPaid);
  const owed = active.reduce((s, r) => s + r.status.remaining, 0);
  const paidBack = paid.reduce((s, r) => s + r.status.paid, 0);

  // In the Paid tab: the panel that was tapped, or else the one with something in it.
  const [picked, setPicked] = useState<'unpaid' | 'paid' | null>(null);
  const panel = picked ?? (active.length > 0 ? 'unpaid' : 'paid');

  // Waiting: oldest first, so nobody is skipped. Answered: newest first.
  const loanRequests = requests
    .filter((r) => r.kind === 'loan')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const waiting = loanRequests.filter((r) => r.status === 'pending');
  const answered = loanRequests
    .filter((r) => r.status !== 'pending')
    .reverse()
    .slice(0, 20);

  const loanRow = ({ loan, status }: (typeof rows)[number]) => (
    <LoanRow key={loan.id} loan={loan} status={status} members={members} />
  );
  const requestRow = (r: (typeof loanRequests)[number]) => <RequestRow key={r.id} request={r} />;

  const requestALoan = (
    <Row
      icon={{ icon: Icons.borrowed, color: theme.tint }}
      title="Request a Loan"
      subtitle="For a member who wants to borrow"
      onPress={requestLoan}
    />
  );

  return (
    <Screen>
      <LargeTitle
        title="Loans"
        action={{ icon: Icons.add, label: 'New loan', onPress: newLoan }}
      />

      <SyncNotice />

      <Segmented
        options={[
          { value: 'active', label: `Active (${active.length})` },
          { value: 'requests', label: `Requests (${waiting.length})` },
          { value: 'paid', label: `Paid (${paid.length})` },
        ]}
        value={tab}
        onChange={showTab}
      />

      {tab === 'active' ? (
        <>
          {waiting.length > 0 ? (
            <Section>
              <Row
                icon={{ icon: Icons.inbox, color: theme.orange }}
                title={`${waiting.length} loan ${waiting.length === 1 ? 'request' : 'requests'} waiting`}
                subtitle="Tap to approve or reject"
                onPress={() => showTab('requests')}
              />
            </Section>
          ) : null}
          {active.length > 0 ? (
            <Section footer={`Still owed to the fund: ${formatPeso(owed)}`}>{active.map(loanRow)}</Section>
          ) : (
            <Section footer="No active loans right now">
              <Row
                icon={{ icon: Icons.newLoan, color: theme.orange }}
                title="New Loan"
                subtitle="Release a loan right away"
                onPress={newLoan}
              />
              {requestALoan}
            </Section>
          )}
        </>
      ) : tab === 'requests' ? (
        <>
          <Section>{requestALoan}</Section>
          <Section
            title="Waiting for Approval"
            footer={waiting.length === 0 ? undefined : 'Approving releases the loan today. Oldest first.'}>
            {waiting.length === 0 ? (
              <Row title="No requests waiting" titleColor={theme.textSecondary} />
            ) : (
              waiting.map(requestRow)
            )}
          </Section>
          {answered.length > 0 ? <Section title="Answered">{answered.map(requestRow)}</Section> : null}
        </>
      ) : (
        <>
          <PanelPicker
            options={[
              {
                value: 'unpaid',
                label: 'Unpaid',
                count: active.length,
                amount: formatPeso(owed),
                caption: 'still to collect',
                icon: Icons.clock,
                color: '#B45309',
              },
              {
                value: 'paid',
                label: 'Paid',
                count: paid.length,
                amount: formatPeso(paidBack),
                caption: 'paid back',
                icon: { ios: 'checkmark', md: 'check' },
                color: '#15803D',
              },
            ]}
            value={panel}
            onChange={setPicked}
          />
          <Section>
            {panel === 'unpaid' ? (
              active.length === 0 ? (
                <Row title="No unpaid loans" titleColor={theme.textSecondary} />
              ) : (
                active.map(({ loan, status }) => (
                  <LoanRow key={loan.id} loan={loan} status={status} members={members} showPaid />
                ))
              )
            ) : paid.length === 0 ? (
              <Row title="No paid loans yet" titleColor={theme.textSecondary} />
            ) : (
              paid.map(loanRow)
            )}
          </Section>
        </>
      )}
    </Screen>
  );
}
