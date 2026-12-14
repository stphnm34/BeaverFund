import { useState } from 'react';

import { Field, Screen, Section, SheetHeader } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth';
import { goBack } from '@/lib/nav';
import { useAuth } from '@/store/auth-store';

/** Change the signed-in user's own password. */
export default function ChangePassword() {
  const theme = useTheme();
  const { user, changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSave = async () => {
    if (!current || !next) return setError('Fill in every field');
    if (next !== confirm) return setError('The new passwords don’t match');
    if (next === current) return setError('Choose a password different from the current one');
    const err = await changePassword(current, next);
    if (err) return setError(err);
    goBack('/settings');
  };

  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setError(null);
  };

  return (
    <Screen edges={['top', 'bottom']} header={<SheetHeader title="Change Password" onDone={onSave} />}>
      <Section
        title={user ? `Signed in as ${user.username}` : undefined}
        footer={error ?? `At least ${MIN_PASSWORD_LENGTH} characters.`}
        footerColor={error ? theme.red : undefined}>
        <Field
          label="Current"
          placeholder="Current password"
          value={current}
          onChangeText={edit(setCurrent)}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          autoFocus
        />
        <Field
          label="New"
          placeholder="New password"
          value={next}
          onChangeText={edit(setNext)}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
        <Field
          label="Confirm"
          placeholder="Repeat new password"
          value={confirm}
          onChangeText={edit(setConfirm)}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          onSubmitEditing={onSave}
        />
      </Section>
    </Screen>
  );
}
