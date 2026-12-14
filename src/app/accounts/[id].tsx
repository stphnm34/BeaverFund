import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import {
  MemberLinkPicker,
  resolveMemberChoice,
  useAvailableMembers,
  useMemberLinker,
} from '@/components/member-link-picker';
import { ActionRow, Field, Row, Screen, Section, SheetHeader } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { Icons } from '@/lib/icons';
import { passwordError } from '@/lib/auth';
import { goBack } from '@/lib/nav';
import { useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** Admin: reset a client's password, change their member, or delete the account. */
export default function EditAccount() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accounts, user, resetPassword, removeAccount, setAccountMember } = useAuth();
  const { members } = useAppStore();
  const account = accounts.find((a) => a.id === id);
  const available = useAvailableMembers(account?.id);
  const linkMember = useMemberLinker();
  const [password, setPassword] = useState('');
  // A link to a member that was removed counts as not linked.
  const linkedId = account?.memberId && members.some((m) => m.id === account.memberId) ? account.memberId : undefined;
  // Linked: keep that member. Not linked: suggest a same-name member, or a new one.
  const [memberChoice, setMemberChoice] = useState<string | undefined>(linkedId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!account) {
    return (
      <Screen
        edges={['top', 'bottom']}
        header={<SheetHeader title="Account" doneLabel="" onDone={() => {}} doneDisabled />}>
        <Section>
          <Row title="This account no longer exists" titleColor={theme.textSecondary} />
        </Section>
      </Screen>
    );
  }

  const choice = resolveMemberChoice(memberChoice, account.name, available);

  const onSave = async () => {
    if (busy) return;
    if (password) {
      const err = passwordError(password);
      if (err) return setError(err);
    }
    setBusy(true);
    let err: string | null = null;
    if (password) err = await resetPassword(account.id, password);
    if (!err && account.role === 'client') {
      const next = linkMember(choice, account.name) ?? null;
      if (next !== (account.memberId ?? null)) err = await setAccountMember(account.id, next);
    }
    setBusy(false);
    if (err) return setError(err);
    close();
  };

  const onDelete = async () => {
    if (
      await confirmAction(
        `Delete @${account.username}?`,
        `${account.name} won’t be able to sign in. Their member and records stay in the fund.`,
        'Delete',
      )
    ) {
      const err = await removeAccount(account.id);
      if (err) return setError(err);
      close();
    }
  };

  return (
    <Screen edges={['top', 'bottom']} header={<SheetHeader title={account.name} onDone={onSave} doneDisabled={busy} />}>
      <Section title="Account">
        <Row title="Username" value={`@${account.username}`} />
        <Row title="Role" value={account.role === 'admin' ? 'Admin' : 'Client'} />
      </Section>

      <Section
        title="Reset Password"
        footer={
          error ??
          'Leave blank to keep the current password. A reset password is temporary: they choose their own at next sign-in.'
        }
        footerColor={error ? theme.red : undefined}>
        <Field
          label="New password"
          placeholder="New password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setError(null);
          }}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
      </Section>

      {account.role === 'client' ? (
        <MemberLinkPicker accountId={account.id} name={account.name} selectedId={choice} onSelect={setMemberChoice} />
      ) : null}

      {account.id !== user?.id && account.role !== 'admin' ? (
        <Section>
          <ActionRow label="Delete Account" destructive icon={Icons.trash} onPress={onDelete} />
        </Section>
      ) : null}
    </Screen>
  );
}

/** Closes the sheet; falls back to the accounts list if it was opened directly. */
function close() {
  goBack('/accounts');
}
