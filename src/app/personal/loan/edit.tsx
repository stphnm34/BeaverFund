import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionRow, DateField, Field, Screen, Section, SheetHeader } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { isValidKey, todayKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { parsePeso, toInputText } from '@/lib/money';
import { goBack } from '@/lib/nav';
import { loanPaid } from '@/lib/personal';
import { newId } from '@/store/app-store';
import { usePersonal } from '@/store/personal-store';

/** Add a loan (money you borrowed), or edit one (?id=…). */
export default function PersonalLoanForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { loans, repayments, save, removeLoan } = usePersonal();
  const existing = id ? loans.find((l) => l.id === id) : undefined;

  const [lender, setLender] = useState(existing?.lender ?? '');
  const [amount, setAmount] = useState(toInputText(existing?.amount ?? 0));
  const [date, setDate] = useState(existing?.date ?? todayKey());
  const [dueDate, setDueDate] = useState<string>(existing?.dueDate ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const paid = existing ? loanPaid(existing, repayments) : 0;
  const amountValue = parsePeso(amount);
  const errors = {
    lender: lender.trim() ? undefined : 'Who did you borrow from?',
    amount: !amountValue
      ? 'Enter the amount to pay back'
      : amountValue < paid
        ? 'Less than what you’ve already paid'
        : undefined,
    date: isValidKey(date) ? undefined : 'Use the format YYYY-MM-DD',
    dueDate: !dueDate.trim()
      ? undefined
      : !isValidKey(dueDate.trim())
        ? 'Use YYYY-MM-DD, or leave blank'
        : dueDate.trim() < date
          ? 'Due date is before the loan date'
          : undefined,
  };
  const err = (e?: string) => (showErrors ? e : undefined);

  const onSave = () => {
    if (errors.lender || errors.amount || errors.date || errors.dueDate) return setShowErrors(true);
    const loanId = existing?.id ?? newId();
    save('loans', {
      id: loanId,
      lender: lender.trim(),
      amount: amountValue!,
      date,
      dueDate: dueDate.trim(),
      note: note.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
    if (existing) goBack('/personal');
    else router.replace({ pathname: '/personal/loan/[id]', params: { id: loanId } });
  };

  const onDelete = async () => {
    if (!existing) return;
    if (
      await confirmAction(
        `Delete loan from ${existing.lender}?`,
        'Its repayments are deleted too. This can’t be undone.',
        'Delete',
      )
    ) {
      removeLoan(existing.id);
      router.dismissTo('/personal');
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={
        <SheetHeader
          title={existing ? 'Edit Loan' : 'New Loan'}
          doneLabel={existing ? 'Save' : 'Add'}
          onDone={onSave}
        />
      }>
      <Section footer="Include any interest you agreed to, so the amount is what you’ll pay back in total.">
        <Field
          label="Borrowed from"
          placeholder="Name, bank or app"
          value={lender}
          onChangeText={setLender}
          autoCapitalize="words"
          autoFocus={!existing}
          maxLength={40}
          error={err(errors.lender)}
        />
        <Field
          label="To pay back"
          prefix="₱"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          error={err(errors.amount)}
        />
        <DateField label="Date borrowed" value={date} onChange={setDate} error={err(errors.date)} />
        <Field
          label="Due date"
          placeholder="YYYY-MM-DD (optional)"
          value={dueDate}
          onChangeText={setDueDate}
          maxLength={10}
          error={err(errors.dueDate)}
        />
        <Field label="Note" placeholder="Optional" value={note} onChangeText={setNote} maxLength={60} />
      </Section>

      {existing ? (
        <Section>
          <ActionRow label="Delete Loan" destructive icon={Icons.trash} onPress={onDelete} />
        </Section>
      ) : null}
    </Screen>
  );
}
