import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import {
  MemberLinkPicker,
  NEW_MEMBER,
  resolveMemberChoice,
  useAvailableMembers,
  useMemberLinker,
} from '@/components/member-link-picker';
import { Field, Screen, Section, SheetHeader } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { MIN_PASSWORD_LENGTH, passwordError, usernameError } from '@/lib/auth';
import { goBack } from '@/lib/nav';
import { useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** Admin: create a client login. */
export default function NewAccount() {
  const theme = useTheme();
  const { createClient, accounts } = useAuth();
  // From a member's screen (?memberId=…): prefill their name and link to them.
  const params = useLocalSearchParams<{ memberId?: string }>();
  const { members } = useAppStore();
  const fromMember = members.find((m) => m.id === params.memberId);
  const [name, setName] = useState(fromMember?.name ?? '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  // undefined until the admin taps a choice: then a same-name member, or a new one.
  const [memberChoice, setMemberChoice] = useState<string | undefined>(fromMember?.id);
  const [error, setError] = useState<string | null>(null);
  const available = useAvailableMembers();
  const linkMember = useMemberLinker();
  const choice = resolveMemberChoice(memberChoice, name, available);

  const [busy, setBusy] = useState(false);

  const onSave = async () => {
    if (busy) return;
    if (choice === NEW_MEMBER && !name.trim()) return setError('Enter a name for the new member');
    // Check the account first so a failed create doesn't leave a stray member.
    const check = usernameError(username, accounts) ?? passwordError(password);
    if (check) return setError(check);
    setBusy(true);
    const memberId = linkMember(choice, name);
    const err = await createClient({ username, name, password, memberId });
    setBusy(false);
    if (err) return setError(err);
    close();
  };

  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setError(null);
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={
        <SheetHeader title="New Client" doneLabel={busy ? 'Creating…' : 'Create'} onDone={onSave} doneDisabled={busy} />
      }>
      <Section
        footer={
          error ??
          `Usernames use letters, numbers, . _ or -. Passwords need at least ${MIN_PASSWORD_LENGTH} characters. Give the client this temporary password; they choose their own when they first sign in.`
        }
        footerColor={error ? theme.red : undefined}>
        <Field
          label="Name"
          placeholder="Full name"
          value={name}
          onChangeText={edit(setName)}
          autoCapitalize="words"
          autoFocus
          maxLength={40}
        />
        <Field
          label="Username"
          placeholder="e.g. juan"
          value={username}
          onChangeText={edit(setUsername)}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={24}
        />
        <Field
          label="Password"
          placeholder="Temporary password"
          value={password}
          onChangeText={edit(setPassword)}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          onSubmitEditing={onSave}
        />
      </Section>

      <MemberLinkPicker name={name} selectedId={choice} onSelect={setMemberChoice} />
    </Screen>
  );
}

/** Closes the sheet; falls back to the accounts list if it was opened directly. */
function close() {
  goBack('/accounts');
}
