import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionRow, DateField, Field, Screen, Section, SheetHeader } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { isValidKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { parsePeso, toInputText } from '@/lib/money';
import { goBack } from '@/lib/nav';
import { newId, useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** Add a member, or edit one when opened with ?id=… */
export default function EditMember() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const settings = useSettings();
  const { members, deposits, loans, save, remove } = useAppStore();
  const { accounts, setAccountMember } = useAuth();
  const existing = id ? members.find((m) => m.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [joinDate, setJoinDate] = useState(existing?.joinDate ?? settings.startDate);
  const [amount, setAmount] = useState(toInputText(existing?.depositAmount ?? settings.depositAmount));
  const [showErrors, setShowErrors] = useState(false);

  const amountValue = parsePeso(amount);
  const duplicate = members.some(
    (m) => m.id !== existing?.id && m.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  const errors = {
    name: !name.trim() ? 'Enter a name' : duplicate ? 'A member with this name already exists' : undefined,
    joinDate: isValidKey(joinDate) ? undefined : 'Use the format YYYY-MM-DD',
    amount: amountValue ? undefined : 'Enter an amount, e.g. 500',
  };
  const err = (e?: string) => (showErrors ? e : undefined);

  // A member with records can't be deleted, or the fund's totals would break.
  const hasRecords =
    !!existing &&
    (deposits.some((d) => d.memberId === existing.id) ||
      loans.some(
        (l) =>
          (l.borrower.kind === 'member' && l.borrower.memberId === existing.id) ||
          (l.borrower.kind === 'outsider' && l.borrower.comakerId === existing.id),
      ));

  const onSave = () => {
    if (errors.name || errors.joinDate || errors.amount) {
      setShowErrors(true);
      return;
    }
    const memberId = existing?.id ?? newId();
    save('members', {
      id: memberId,
      name: name.trim(),
      phone: phone.trim(),
      joinDate,
      depositAmount: amountValue!,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
    if (existing) goBack('/members');
    else router.replace({ pathname: '/member/[id]', params: { id: memberId } });
  };

  const onDelete = async () => {
    if (!existing) return;
    if (await confirmAction(`Remove ${existing.name}?`, 'This can’t be undone.', 'Remove')) {
      remove('members', existing.id);
      // Its client login (if any) stays, but is no longer linked to a member.
      accounts.filter((a) => a.memberId === existing.id).forEach((a) => setAccountMember(a.id, null));
      router.dismissTo('/members');
    }
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={
        <SheetHeader
          title={existing ? 'Edit Member' : 'New Member'}
          doneLabel={existing ? 'Save' : 'Add'}
          onDone={onSave}
        />
      }>
      <Section>
        <Field
          label="Name"
          placeholder="Full name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoFocus={!existing}
          maxLength={40}
          error={err(errors.name)}
        />
        <Field
          label="Mobile"
          placeholder="Optional"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          maxLength={16}
        />
      </Section>

      <Section footer="Used to check whether the member is up to date with deposits.">
        <Field
          label="Deposit amount"
          prefix="₱"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          error={err(errors.amount)}
        />
        <DateField label="Joined" value={joinDate} onChange={setJoinDate} error={err(errors.joinDate)} />
      </Section>

      {existing ? (
        <Section
          footer={hasRecords ? 'This member has deposits or loans recorded, so they can’t be removed.' : undefined}>
          <ActionRow label="Remove Member" destructive icon={Icons.trash} onPress={onDelete} disabled={hasRecords} />
        </Section>
      ) : null}
    </Screen>
  );
}
