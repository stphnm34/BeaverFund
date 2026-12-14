import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormFrame } from '@/components/form-frame';
import { ActionRow, DateField, Field, PickList, Section, Segmented } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { formatShort, isValidKey, todayKey } from '@/lib/dates';
import { loanStatus } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso, parsePeso, toInputText } from '@/lib/money';
import { borrowerName, newId, useAppStore } from '@/store/app-store';

/**
 * Admin: record a loan payment, or edit one.
 * Give `onClose` to show it as part of a page instead of as a sheet.
 */
export function PaymentForm({
  id,
  loanId: presetLoan,
  onSaved,
  onClose,
}: {
  /** The payment to edit; leave out to add a new one. */
  id?: string;
  /** Already chosen when the form opens. */
  loanId?: string;
  onSaved: () => void;
  onClose?: () => void;
}) {
  const theme = useTheme();
  const { members, loans, payments, save, remove } = useAppStore();
  const today = todayKey();
  const existing = id ? payments.find((p) => p.id === id) : undefined;

  // Loans that still have a balance (plus this payment's loan when editing).
  const choices = useMemo(
    () =>
      loans
        .map((loan) => ({ id: loan.id, loan, status: loanStatus(loan, payments, today) }))
        .filter((c) => !c.status.fullyPaid || c.id === existing?.loanId || c.id === presetLoan)
        .sort((a, b) => borrowerName(members, a.loan).localeCompare(borrowerName(members, b.loan))),
    [loans, payments, today, existing, presetLoan, members],
  );

  const [loanId, setLoanId] = useState<string | null>(existing?.loanId ?? presetLoan ?? null);
  const selected = choices.find((c) => c.id === loanId);

  // Suggested amounts: the next payment, or everything left.
  const nextDueOf = (c?: (typeof choices)[number]) =>
    c?.status.next ? Math.min(c.status.next.amount - c.status.next.covered, c.status.remaining) : 0;
  const nextDue = nextDueOf(selected);
  const payoff = selected?.status.remaining ?? 0;

  const [amount, setAmount] = useState(toInputText(existing?.amount ?? nextDue));
  const [date, setDate] = useState(existing?.date ?? today);
  const [note, setNote] = useState(existing?.note ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const amountValue = parsePeso(amount);
  // When editing, this payment is already counted in "remaining".
  const maxAllowed = payoff + (existing?.amount ?? 0);
  const errors = {
    loan: loanId ? undefined : 'Choose the loan being paid',
    amount: !amountValue
      ? 'Enter an amount'
      : selected && amountValue > maxAllowed
        ? `More than what’s left (${formatPeso(maxAllowed)})`
        : undefined,
    date: isValidKey(date) && date <= today ? undefined : 'Use YYYY-MM-DD, not a future date',
  };
  const err = (e?: string) => (showErrors ? e : undefined);

  const pickLoan = (picked: string) => {
    setLoanId(picked);
    if (!existing) setAmount(toInputText(nextDueOf(choices.find((x) => x.id === picked))));
  };

  const onSave = () => {
    if (errors.loan || errors.amount || errors.date) {
      setShowErrors(true);
      return;
    }
    save('payments', {
      id: existing?.id ?? newId(),
      loanId: loanId!,
      amount: amountValue!,
      date,
      note: note.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
    onSaved();
  };

  const onDelete = async () => {
    if (!existing) return;
    if (await confirmAction('Delete this payment?', 'This can’t be undone.', 'Delete')) {
      remove('payments', existing.id);
      onSaved();
    }
  };

  // Quick-fill choices, shown as a segmented control.
  const quick =
    selected && !existing && payoff > 0
      ? [
          ...(nextDue > 0 && nextDue !== payoff ? [{ value: 'next', label: `Next ${formatPeso(nextDue)}` }] : []),
          { value: 'full', label: `In full ${formatPeso(payoff)}` },
        ]
      : [];
  const quickValue = amountValue === nextDue ? 'next' : amountValue === payoff ? 'full' : '';

  const summary = selected
    ? `${formatPeso(selected.status.remaining)} left to pay` +
      (selected.status.next ? ` · next due ${formatShort(selected.status.next.dueDate)}` : '') +
      (selected.status.fines > 0 ? ` · includes ${formatPeso(selected.status.fines)} in fines` : '')
    : undefined;
  const paysOff = !!selected && !!amountValue && amountValue === maxAllowed && !existing;

  return (
    <FormFrame
      title={existing ? 'Edit Payment' : 'Loan Payment'}
      doneLabel={onClose ? 'Save Payment' : 'Save'}
      doneDisabled={choices.length === 0}
      onDone={onSave}
      onClose={onClose}>
      <Section
        footer={
          paysOff
            ? 'This pays off the loan completely. 🎉'
            : 'The date decides whether a payment was late, so use the day the money was received.'
        }
        footerColor={paysOff ? theme.greenText : undefined}>
        <Field
          label="Amount"
          prefix="₱"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          error={err(errors.amount)}
        />
        {quick.length > 0 ? (
          <View style={styles.inset}>
            <Segmented
              options={quick}
              value={quickValue}
              onChange={(v) => setAmount(toInputText(v === 'next' ? nextDue : payoff))}
            />
          </View>
        ) : null}
        <DateField label="Date paid" value={date} onChange={setDate} error={err(errors.date)} />
        <Field label="Note" placeholder="Optional, e.g. GCash ref" value={note} onChangeText={setNote} maxLength={60} />
      </Section>

      <PickList
        title="Loan"
        items={choices}
        selectedId={loanId}
        onSelect={pickLoan}
        render={(c) => ({
          title: borrowerName(members, c.loan),
          subtitle: `${formatPeso(c.status.remaining)} left${c.status.overdueCount > 0 ? ' · late' : ''}`,
        })}
        empty="There are no loans with a balance."
        error={err(errors.loan)}
        footer={selected && !existing ? summary : undefined}
      />

      {existing ? (
        <Section>
          <ActionRow label="Delete Payment" destructive icon={Icons.trash} onPress={onDelete} />
        </Section>
      ) : null}
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  inset: { paddingHorizontal: Spacing.three, paddingVertical: 10 },
});
