import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormFrame } from '@/components/form-frame';
import { ProofOfPayment } from '@/components/proof-of-payment';
import { DateField, Field, PickList, Row, Section, Segmented } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { isMembersLoan, useRole } from '@/hooks/use-role';
import { useTheme } from '@/hooks/use-theme';
import { formatShort, isValidKey, todayKey } from '@/lib/dates';
import { formatRate, fundSummary, loanDueDates, loanInterest, loanStatus, splitAmount } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso, parsePeso, toInputText } from '@/lib/money';
import type { Receipt } from '@/lib/receipt';
import { looksLikeReference } from '@/lib/reference';
import { sameReference } from '@/lib/requests';
import type { FundRequest } from '@/lib/types';
import { newId, useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

const TITLES: Record<FundRequest['kind'], string> = {
  deposit: 'Deposit Singking Fund',
  payment: 'Request Payment',
  loan: 'Request a Loan',
};

/** Common terms, one tap away. Any other number of months can be typed. */
const TERMS = ['1', '3', '6', '12'].map((m) => ({ value: m, label: `${m} mo` }));

/**
 * Client: ask the admin to record a deposit, a loan payment or a new loan.
 * A deposit paid online needs a receipt whose reference number can be read clearly; cash doesn't.
 * The admin can also send a loan request for a member who asked in person.
 * Give `onClose` to show it as part of a page instead of as a sheet.
 */
export function RequestForm({
  kind,
  onSent,
  onClose,
}: {
  kind: FundRequest['kind'];
  /** The request was sent, or there was nothing to send. */
  onSent: (sent: boolean) => void;
  onClose?: () => void;
}) {
  const theme = useTheme();
  const settings = useSettings();
  const { members, deposits, loans, payments, requests, save } = useAppStore();
  const { user } = useAuth();
  const { isAdmin, member } = useRole();
  const today = todayKey();

  // For payments: the member's own loans that still have a balance.
  const myLoans = useMemo(
    () =>
      loans
        .filter((l) => l.borrower.kind === 'member' && isMembersLoan(l, member?.id))
        .map((l) => ({ id: l.id, loan: l, status: loanStatus(l, payments, today) }))
        .filter((x) => !x.status.fullyPaid),
    [loans, payments, member?.id, today],
  );

  // An admin who isn't a member themselves picks who the loan is for.
  const picking = kind === 'loan' && isAdmin && !member;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const memberId = member?.id ?? (picking ? pickedId : null);

  const [loanId, setLoanId] = useState<string | null>(myLoans.length === 1 ? myLoans[0].id : null);
  const nextDue = (id: string | null) => {
    const s = myLoans.find((x) => x.id === id)?.status;
    return s?.next ? s.next.amount - s.next.covered : (s?.remaining ?? 0);
  };
  const [amount, setAmount] = useState(
    toInputText(kind === 'deposit' ? (member?.depositAmount ?? 0) : kind === 'payment' ? nextDue(loanId) : 0),
  );
  const [months, setMonths] = useState('3');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [paidBy, setPaidBy] = useState<'online' | 'cash'>('online');
  // Needs a receipt.
  const online = kind === 'deposit' && paidBy === 'online';
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [typedReference, setTypedReference] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  // The number on the receipt: read from the picture, or typed where reading isn't available.
  const typing = online && receipt?.reference === 'type';
  const reference =
    typeof receipt?.reference === 'object' ? receipt.reference.value : typing ? typedReference.trim() : '';
  const used = reference ? sameReference(reference, requests) : undefined;

  const amountValue = parsePeso(amount);
  const monthsValue = Number(months);
  const monthsOk = Number.isInteger(monthsValue) && monthsValue >= 1 && monthsValue <= 36;
  const remaining = myLoans.find((x) => x.id === loanId)?.status.remaining ?? 0;

  const errors = {
    member: picking && !memberId ? 'Choose who wants to borrow' : undefined,
    loan: kind === 'payment' && !loanId ? 'Choose the loan you paid' : undefined,
    amount: !amountValue
      ? 'Enter an amount'
      : kind === 'payment' && loanId && amountValue > remaining
        ? `Only ${formatPeso(remaining)} is left on this loan`
        : undefined,
    months: kind === 'loan' && !monthsOk ? 'Enter 1 to 36 months' : undefined,
    reference:
      !online ? undefined : !looksLikeReference(reference) ? 'Enter the reference number' : used ? 'Already sent' : undefined,
    date: kind !== 'loan' && !(isValidKey(date) && date <= today) ? 'Use YYYY-MM-DD, not a future date' : undefined,
  };
  const err = (e?: string) => (showErrors ? e : undefined);

  const onSend = () => {
    if (!user || (!member && !picking)) return onSent(false);
    if (Object.values(errors).some(Boolean)) return setShowErrors(true);
    save('requests', {
      id: newId(),
      kind,
      accountId: user.id,
      memberId: memberId!,
      ...(kind === 'payment' ? { loanId: loanId! } : {}),
      ...(kind === 'deposit' && !online ? { cash: true } : {}),
      ...(online ? { reference, proof: receipt!.picture, ...(typing ? { referenceTyped: true } : {}) } : {}),
      ...(kind === 'loan' ? { months: monthsValue } : {}),
      amount: amountValue!,
      date: kind === 'loan' ? today : date,
      note: note.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    onSent(true);
  };

  if (!member && !picking) {
    return (
      <FormFrame title={TITLES[kind]} doneLabel="OK" onDone={() => onSent(false)} onClose={onClose}>
        <Section footer="Ask the admin to link your account to your fund member first.">
          <Row title="Account not linked" titleColor={theme.textSecondary} />
        </Section>
      </FormFrame>
    );
  }

  // What the loan would look like if the admin approved it today (always paid monthly).
  const preview =
    kind === 'loan' && amountValue && monthsOk
      ? (() => {
          const interest = loanInterest(amountValue, settings.interestRateBps, monthsValue);
          const total = amountValue + interest;
          return {
            interest,
            total,
            each: splitAmount(total, monthsValue)[0],
            firstDue: loanDueDates({ months: monthsValue, payEvery: 'monthly', releaseDate: today })[0],
          };
        })()
      : null;

  const cash = fundSummary(deposits, loans, payments, today).cashOnHand;
  const overCash = kind === 'loan' && !!amountValue && amountValue > cash;

  // Things worth knowing before sending another loan request.
  const who = picking ? 'This member' : 'You';
  const has = picking ? 'has' : 'have';
  const waiting = memberId
    ? requests.find((r) => r.kind === 'loan' && r.status === 'pending' && r.memberId === memberId)
    : undefined;
  const owed = memberId
    ? loans
        .filter((l) => l.borrower.kind === 'member' && l.borrower.memberId === memberId)
        .reduce((sum, l) => sum + loanStatus(l, payments, today).remaining, 0)
    : 0;
  // Rule: only members who have deposited can borrow. Anyone may ask; approving checks it (lib/requests).
  const noDeposit = !!memberId && !deposits.some((d) => d.memberId === memberId);
  const headsUp = [
    noDeposit
      ? `${who} ${picking ? 'hasn’t' : 'haven’t'} made a deposit yet. You can send this now, but the admin can only approve it after the first deposit.`
      : '',
    waiting ? `${who} already ${has} a request for ${formatPeso(waiting.amount)} waiting.` : '',
    owed > 0 ? `${who} still ${picking ? 'owes' : 'owe'} ${formatPeso(owed)} on other loans.` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <FormFrame
      title={TITLES[kind]}
      doneLabel={!onClose ? 'Send' : kind === 'deposit' ? 'Send Deposit' : 'Send Request'}
      // An online deposit can't be sent until the receipt's number is clear.
      doneDisabled={online && (!receipt || receipt.reference === 'unclear' || !!used)}
      onDone={onSend}
      onClose={onClose}>
      {kind === 'deposit' ? (
        <Segmented
          options={[
            { value: 'online', label: 'Online' },
            { value: 'cash', label: 'Cash' },
          ]}
          value={paidBy}
          onChange={setPaidBy}
        />
      ) : null}
      {online ? (
        <ProofOfPayment
          receipt={receipt}
          onChange={setReceipt}
          problem={
            used ? `You already sent ${formatPeso(used.amount)} with the reference number ${used.reference}.` : undefined
          }
        />
      ) : null}
      {typing ? (
        <Section>
          <Field
            label="Reference number"
            placeholder="From your receipt"
            value={typedReference}
            onChangeText={setTypedReference}
            autoCapitalize="characters"
            maxLength={40}
            error={err(errors.reference)}
          />
        </Section>
      ) : null}

      {kind === 'payment' ? (
        <PickList
          title="Loan"
          items={myLoans}
          selectedId={loanId}
          onSelect={(id) => {
            setLoanId(id);
            setAmount(toInputText(nextDue(id)));
          }}
          render={(x) => ({
            title: `${formatPeso(x.loan.principal)} borrowed ${formatShort(x.loan.releaseDate)}`,
            subtitle: `${formatPeso(x.status.remaining)} left`,
          })}
          empty="You have no loans with a balance."
          error={err(errors.loan)}
        />
      ) : null}

      <Section
        footer={
          kind === 'loan'
            ? overCash
              ? `This is more than the fund has on hand (${formatPeso(cash)}), so it may not be approved.`
              : `The fund has ${formatPeso(cash)} on hand. Interest is ${formatRate(settings.interestRateBps)} a month on the amount borrowed.`
            : kind === 'deposit' && !online
              ? 'Hand the cash to the admin. They approve this once they have the money, and then it’s added to the fund.'
              : online
                ? 'The admin gets your receipt and its reference number, and checks them before it’s added to the fund.'
                : 'The admin checks your payment before it’s added to the fund.'
        }
        footerColor={overCash ? theme.orangeText : undefined}>
        <Field
          label={kind === 'loan' ? 'Amount to borrow' : kind === 'deposit' && !online ? 'Cash given' : 'Amount paid'}
          prefix="₱"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          autoFocus={kind === 'loan' && !onClose}
          error={err(errors.amount)}
        />
        {kind === 'loan' ? (
          <>
            <Field
              label="Months to pay"
              keyboardType="number-pad"
              value={months}
              onChangeText={setMonths}
              maxLength={2}
              suffix="mo"
              error={err(errors.months)}
            />
            <View style={styles.inset}>
              <Segmented options={TERMS} value={months} onChange={setMonths} />
            </View>
          </>
        ) : (
          <DateField label={kind === 'deposit' && !online ? 'Date given' : 'Date paid'} value={date} onChange={setDate} error={err(errors.date)} />
        )}
        <Field
          label="Note"
          placeholder={kind === 'loan' ? 'Optional, what it’s for' : kind === 'deposit' ? 'Optional' : 'Optional, e.g. GCash ref'}
          value={note}
          onChangeText={setNote}
          // Saved together with the reference number.
          maxLength={kind === 'deposit' ? 30 : 60}
        />
      </Section>

      {preview ? (
        <Section
          title="If Approved Today"
          footer={`Late fine: ${formatPeso(settings.lateFine)} per late payment${
            settings.graceDays > 0 ? ` after ${settings.graceDays} grace days` : ''
          }. The admin decides.`}>
          <Row
            title={monthsValue === 1 ? 'One payment of' : `${monthsValue} monthly payments of`}
            value={formatPeso(preview.each)}
            valueColor={theme.text}
          />
          <Row title="First payment due" value={formatShort(preview.firstDue)} />
          <Row
            title={`Interest (${formatRate(settings.interestRateBps)} × ${monthsValue} mo)`}
            value={formatPeso(preview.interest)}
          />
          <Row title="Total to pay back" value={formatPeso(preview.total)} />
        </Section>
      ) : null}

      {picking ? (
        <PickList
          title="Who Wants to Borrow"
          items={[...members].sort((a, b) => a.name.localeCompare(b.name))}
          selectedId={pickedId}
          onSelect={setPickedId}
          render={(m) => ({ title: m.name })}
          empty="Add a member first."
          error={err(errors.member)}
        />
      ) : null}

      {kind === 'loan' && headsUp ? (
        <Section>
          <Row
            icon={{ icon: Icons.warning, color: theme.orange }}
            title="Heads up"
            subtitle={headsUp}
            subtitleLines={4}
          />
        </Section>
      ) : null}
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  inset: { paddingHorizontal: Spacing.three, paddingVertical: 10 },
});
