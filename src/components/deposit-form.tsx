import { useState } from 'react';

import { FormFrame } from '@/components/form-frame';
import { ActionRow, DateField, Field, PickList, Section } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { isValidKey, todayKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { formatPeso, parsePeso, toInputText } from '@/lib/money';
import { newId, useAppStore } from '@/store/app-store';

/**
 * Admin: record a member's deposit, or edit one.
 * Give `onClose` to show it as part of a page instead of as a sheet.
 */
export function DepositForm({
  id,
  memberId: presetMember,
  onSaved,
  onClose,
}: {
  /** The deposit to edit; leave out to add a new one. */
  id?: string;
  /** Already chosen when the form opens. */
  memberId?: string;
  onSaved: () => void;
  onClose?: () => void;
}) {
  const { members, deposits, save, remove } = useAppStore();
  const existing = id ? deposits.find((d) => d.id === id) : undefined;
  const sortedMembers = [...members].sort((a, b) => a.name.localeCompare(b.name));

  const initialMember = existing?.memberId ?? presetMember ?? null;
  const [memberId, setMemberId] = useState<string | null>(initialMember);
  const [amount, setAmount] = useState(
    toInputText(existing?.amount ?? members.find((m) => m.id === initialMember)?.depositAmount ?? 0),
  );
  const [date, setDate] = useState(existing?.date ?? todayKey());
  const [note, setNote] = useState(existing?.note ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const amountValue = parsePeso(amount);
  const errors = {
    member: memberId ? undefined : 'Choose a member',
    amount: amountValue ? undefined : 'Enter an amount',
    date: isValidKey(date) && date <= todayKey() ? undefined : 'Use YYYY-MM-DD, not a future date',
  };
  const err = (e?: string) => (showErrors ? e : undefined);

  const pickMember = (picked: string) => {
    setMemberId(picked);
    // Prefill with the member's usual deposit when adding.
    if (!existing) setAmount(toInputText(members.find((m) => m.id === picked)?.depositAmount ?? 0));
  };

  const onSave = () => {
    if (errors.member || errors.amount || errors.date) {
      setShowErrors(true);
      return;
    }
    save('deposits', {
      id: existing?.id ?? newId(),
      memberId: memberId!,
      amount: amountValue!,
      date,
      note: note.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
    onSaved();
  };

  const onDelete = async () => {
    if (!existing) return;
    if (await confirmAction('Delete this deposit?', 'This can’t be undone.', 'Delete')) {
      remove('deposits', existing.id);
      onSaved();
    }
  };

  return (
    <FormFrame
      title={existing ? 'Edit Deposit' : 'New Deposit'}
      doneLabel={onClose ? 'Save Deposit' : 'Save'}
      doneDisabled={members.length === 0}
      onDone={onSave}
      onClose={onClose}>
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
        <Field label="Note" placeholder="Optional, e.g. GCash ref" value={note} onChangeText={setNote} maxLength={60} />
      </Section>

      <PickList
        title="Member"
        items={sortedMembers}
        selectedId={memberId}
        onSelect={pickMember}
        render={(m) => ({ title: m.name, subtitle: `${formatPeso(m.depositAmount)} per deposit` })}
        empty="Add members first in the Members tab."
        error={err(errors.member)}
      />

      {existing ? (
        <Section>
          <ActionRow label="Delete Deposit" destructive icon={Icons.trash} onPress={onDelete} />
        </Section>
      ) : null}
    </FormFrame>
  );
}
