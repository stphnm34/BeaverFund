import { useState } from 'react';

import { FormFrame } from '@/components/form-frame';
import { ActionRow, DateField, Field, Section, Segmented } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { isValidKey, todayKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { formatPeso, parsePeso, toInputText } from '@/lib/money';
import { savingsBalance } from '@/lib/personal';
import { newId } from '@/store/app-store';
import { usePersonal } from '@/store/personal-store';

/**
 * Add to or withdraw from personal savings, or edit an entry.
 * Give `onClose` to show it as part of a page instead of as a sheet.
 */
export function SavingForm({
  id,
  startAs = 'in',
  onSaved,
  onClose,
}: {
  /** The entry to edit; leave out to add a new one. */
  id?: string;
  startAs?: 'in' | 'out';
  onSaved: () => void;
  onClose?: () => void;
}) {
  const { savings, save, remove } = usePersonal();
  const existing = id ? savings.find((s) => s.id === id) : undefined;

  const [kind, setKind] = useState<'in' | 'out'>(existing?.kind ?? startAs);
  const [amount, setAmount] = useState(toInputText(existing?.amount ?? 0));
  const [date, setDate] = useState(existing?.date ?? todayKey());
  const [note, setNote] = useState(existing?.note ?? '');
  const [showErrors, setShowErrors] = useState(false);

  // What's available to withdraw, not counting the entry being edited.
  const available = savingsBalance(savings.filter((s) => s.id !== existing?.id));
  const amountValue = parsePeso(amount);
  const errors = {
    amount: !amountValue
      ? 'Enter an amount'
      : kind === 'out' && amountValue > available
        ? `You only have ${formatPeso(Math.max(0, available))} saved`
        : undefined,
    date: isValidKey(date) && date <= todayKey() ? undefined : 'Use YYYY-MM-DD, not a future date',
  };
  const err = (e?: string) => (showErrors ? e : undefined);

  const onSave = () => {
    if (errors.amount || errors.date) return setShowErrors(true);
    save('savings', {
      id: existing?.id ?? newId(),
      kind,
      amount: amountValue!,
      date,
      note: note.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
    onSaved();
  };

  const onDelete = async () => {
    if (!existing) return;
    if (await confirmAction('Delete this entry?', 'This can’t be undone.', 'Delete')) {
      remove('savings', existing.id);
      onSaved();
    }
  };

  const title = existing ? 'Edit Entry' : kind === 'in' ? 'Add to Savings' : 'Withdraw';

  return (
    <FormFrame
      title={title}
      doneLabel={!onClose ? 'Save' : kind === 'in' ? 'Add Savings' : 'Withdraw'}
      onDone={onSave}
      onClose={onClose}>
      {/* On a page, the buttons that open the form already choose between these. */}
      {onClose ? null : (
        <Segmented
          options={[
            { value: 'in', label: 'Add' },
            { value: 'out', label: 'Withdraw' },
          ]}
          value={kind}
          onChange={setKind}
        />
      )}
      <Section footer={kind === 'out' ? `Available: ${formatPeso(Math.max(0, available))}` : undefined}>
        <Field
          label="Amount"
          prefix="₱"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          autoFocus={!existing && !onClose}
          error={err(errors.amount)}
        />
        <DateField label="Date" value={date} onChange={setDate} error={err(errors.date)} />
        <Field label="Note" placeholder="Optional, e.g. payday" value={note} onChangeText={setNote} maxLength={60} />
      </Section>

      {existing ? (
        <Section>
          <ActionRow label="Delete Entry" destructive icon={Icons.trash} onPress={onDelete} />
        </Section>
      ) : null}
    </FormFrame>
  );
}
