import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionRow, DateField, Field, Row, Screen, Section, SheetHeader } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { isValidKey, todayKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { formatPeso, parsePeso, toInputText } from '@/lib/money';
import { goBack } from '@/lib/nav';
import { loanRemaining } from '@/lib/personal';
import { newId } from '@/store/app-store';
import { usePersonal } from '@/store/personal-store';

/** Record a repayment on a personal loan (?loanId=…), or edit one (?id=…). */
export default function RepayForm() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ loanId: string; id?: string }>();
  const { loans, repayments, save, remove } = usePersonal();
  const loan = loans.find((l) => l.id === params.loanId);
  const existing = params.id ? repayments.find((r) => r.id === params.id) : undefined;

  // What's left on the loan, not counting the repayment being edited.
  const left = loan
    ? loanRemaining(
        loan,
        repayments.filter((r) => r.id !== existing?.id),
      )
    : 0;

  const [amount, setAmount] = useState(toInputText(existing?.amount ?? left));
  const [date, setDate] = useState(existing?.date ?? todayKey());
  const [note, setNote] = useState(existing?.note ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const amountValue = parsePeso(amount);
  const errors = {
    amount: !amountValue
      ? 'Enter an amount'
      : amountValue > left
        ? `Only ${formatPeso(left)} is left to pay`
        : undefined,
    date: isValidKey(date) && date <= todayKey() ? undefined : 'Use YYYY-MM-DD, not a future date',
  };
  const err = (e?: string) => (showErrors ? e : undefined);

  const onSave = () => {
    if (!loan) return goBack('/personal');
    if (errors.amount || errors.date) return setShowErrors(true);
    save('repayments', {
      id: existing?.id ?? newId(),
      loanId: loan.id,
      amount: amountValue!,
      date,
      note: note.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
    goBack('/personal');
  };

  const onDelete = async () => {
    if (!existing) return;
    if (await confirmAction('Delete this repayment?', 'This can’t be undone.', 'Delete')) {
      remove('repayments', existing.id);
      goBack('/personal');
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={<SheetHeader title={existing ? 'Edit Repayment' : 'Repayment'} onDone={onSave} doneDisabled={!loan} />}>
      {loan ? (
        <>
          <Section footer={`${formatPeso(left)} left on this loan.`}>
            <Row title="Loan from" value={loan.lender} />
          </Section>
          <Section>
            <Field
              label="Amount"
              prefix="₱"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              error={err(errors.amount)}
            />
            <DateField label="Date paid" value={date} onChange={setDate} error={err(errors.date)} />
            <Field
              label="Note"
              placeholder="Optional, e.g. GCash ref"
              value={note}
              onChangeText={setNote}
              maxLength={60}
            />
          </Section>
          {existing ? (
            <Section>
              <ActionRow label="Delete Repayment" destructive icon={Icons.trash} onPress={onDelete} />
            </Section>
          ) : null}
        </>
      ) : (
        <Section>
          <Row title="This loan no longer exists" titleColor={theme.textSecondary} />
        </Section>
      )}
    </Screen>
  );
}
