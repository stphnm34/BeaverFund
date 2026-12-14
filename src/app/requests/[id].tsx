import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Button, Row, Screen, Section, SheetHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { formatLong, formatShort, todayKey } from '@/lib/dates';
import { formatRate, fundSummary, loanInterest, loanStatus } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso } from '@/lib/money';
import { goBack } from '@/lib/nav';
import { approve, REQUEST_BADGE, REQUEST_LABEL, sameReference } from '@/lib/requests';
import { memberName, newId, useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** Admin: look at one client request and approve or reject it. */
export default function ReviewRequest() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const settings = useSettings();
  const { requests, members, deposits, loans, payments, save } = useAppStore();
  const { accounts } = useAuth();
  const req = requests.find((r) => r.id === id);
  const today = todayKey();
  const [error, setError] = useState<string | null>(null);
  const [large, setLarge] = useState(false);

  if (!req) {
    return (
      <Screen
        edges={['top', 'bottom']}
        header={<SheetHeader title="Request" doneLabel="Done" onDone={() => goBack('/requests')} />}>
        <Section>
          <Row title="This request no longer exists" titleColor={theme.textSecondary} />
        </Section>
      </Screen>
    );
  }

  const account = accounts.find((a) => a.id === req.accountId);
  const loan = req.loanId ? loans.find((l) => l.id === req.loanId) : undefined;
  const loanLeft = loan ? loanStatus(loan, payments, today).remaining : 0;
  const interest = req.kind === 'loan' ? loanInterest(req.amount, settings.interestRateBps, req.months ?? 1) : 0;
  const pending = req.status === 'pending';
  const twin = pending && req.reference ? sameReference(req.reference, requests, req.id) : undefined;
  // The picture is only needed to decide; the reference number stays.
  const decided = { ...req, proof: undefined, decidedAt: new Date().toISOString() };
  // What helps decide on a loan: the member's own deposits and what they still owe.
  const deposited = deposits.filter((d) => d.memberId === req.memberId).reduce((sum, d) => sum + d.amount, 0);
  const owed = loans
    .filter((l) => l.borrower.kind === 'member' && l.borrower.memberId === req.memberId)
    .reduce((sum, l) => sum + loanStatus(l, payments, today).remaining, 0);
  const cash = fundSummary(deposits, loans, payments, today).cashOnHand;

  const onApprove = () => {
    const result = approve(req, {
      settings,
      memberIds: new Set(members.map((m) => m.id)),
      deposits,
      loans,
      payments,
      today,
      newId,
    });
    if (!result.ok) return setError(result.error);
    // Create the record, then mark the request approved and point it at the record.
    if (result.collection === 'deposits') save('deposits', result.item);
    else if (result.collection === 'payments') save('payments', result.item);
    else save('loans', result.item);
    save('requests', { ...decided, status: 'approved', recordId: result.item.id });
    goBack('/requests');
  };

  const onReject = async () => {
    if (
      await confirmAction(
        'Reject this request?',
        'Nothing is added to the fund. The client sees it as rejected.',
        'Reject',
      )
    ) {
      save('requests', { ...decided, status: 'rejected' });
      goBack('/requests');
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={
        <SheetHeader title={`${REQUEST_LABEL[req.kind]} Request`} doneLabel="Done" onDone={() => goBack('/requests')} />
      }>
      <Section title="Request" footer={error ?? undefined} footerColor={error ? theme.red : undefined}>
        <Row title="Member" value={memberName(members, req.memberId)} />
        <Row title="Sent by" value={account ? `@${account.username}` : 'Deleted account'} />
        <Row title="Amount" value={formatPeso(req.amount)} valueColor={theme.text} />
        {req.kind === 'loan' ? (
          <>
            <Row title="Months to pay" value={String(req.months ?? 1)} />
            <Row
              title={`Interest (${formatRate(settings.interestRateBps)} × ${req.months ?? 1} mo)`}
              value={formatPeso(interest)}
            />
            <Row title="To pay back" value={formatPeso(req.amount + interest)} valueColor={theme.text} />
          </>
        ) : (
          <Row title={req.cash ? 'Date given' : 'Date paid'} value={formatLong(req.date)} />
        )}
        {req.cash ? (
          <Row
            title="Paid with"
            subtitle={pending ? 'Approve only once you have the money' : undefined}
            value="Cash"
            valueColor={theme.text}
          />
        ) : null}
        {req.reference ? (
          <Row
            title="Reference no."
            subtitle={
              twin
                ? `Already used by ${memberName(members, twin.memberId)} for ${formatPeso(twin.amount)}, sent ${formatShort(twin.createdAt.slice(0, 10))}`
                : req.referenceTyped
                  ? 'Typed by the member'
                  : 'Read from the receipt'
            }
            value={req.reference}
            valueColor={twin ? theme.red : theme.text}
            badge={twin ? <Badge label="Duplicate" tone="red" /> : undefined}
          />
        ) : null}
        {req.kind === 'payment' ? (
          <Row
            title="Loan"
            subtitle={loan ? `${formatPeso(loan.principal)} from ${formatShort(loan.releaseDate)}` : 'No longer exists'}
            value={loan ? `${formatPeso(loanLeft)} left` : undefined}
          />
        ) : null}
        {req.note ? <Row title="Note" subtitle={req.note} /> : null}
        <Row title="Status" badge={<Badge {...REQUEST_BADGE[req.status]} />} />
      </Section>

      {req.proof ? (
        <Section
          title="Proof of Payment"
          footer="Check that the amount, date and reference number match, and that the money arrived. The picture is removed once you approve or reject; the reference number stays.">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={large ? 'Make the receipt smaller' : 'Make the receipt bigger'}
            onPress={() => setLarge(!large)}
            style={styles.proof}>
            <Image
              source={{ uri: req.proof }}
              style={large ? styles.proofLarge : styles.proofSmall}
              contentFit="contain"
              alt="Receipt sent by the member"
            />
          </Pressable>
        </Section>
      ) : null}

      {pending ? (
        <View style={styles.buttons}>
          <Button label="Approve" icon={Icons.payment} onPress={onApprove} />
          <Button label="Reject" variant="destructive" onPress={onReject} />
        </View>
      ) : null}

      {pending && req.kind === 'loan' ? (
        <Section
          footer={
            (req.amount > cash ? `This is more than the cash on hand (${formatPeso(cash)}). ` : '') +
            'Approving releases the loan today with the fund’s current interest, fine and monthly payments. To change the terms, reject it and create the loan yourself.'
          }
          footerColor={req.amount > cash ? theme.orangeText : undefined}>
          <Row
            title="Cash on hand"
            value={formatPeso(cash)}
            valueColor={req.amount > cash ? theme.orangeText : undefined}
          />
          <Row
            title="Member’s deposits"
            subtitle={deposited > 0 ? undefined : 'They need a deposit before you can approve this'}
            value={formatPeso(deposited)}
            valueColor={deposited > 0 ? undefined : theme.orangeText}
          />
          <Row
            title="Member still owes"
            value={formatPeso(owed)}
            valueColor={owed > 0 ? theme.orangeText : undefined}
          />
          <Row title="Released" value="Today" />
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: Spacing.two },
  proof: { padding: Spacing.three },
  proofSmall: { width: '100%', height: 260 },
  proofLarge: { width: '100%', height: 640 },
});
