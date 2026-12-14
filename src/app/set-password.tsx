import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Field, Icon, Screen, Section } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth';
import { Icons } from '@/lib/icons';
import { useAuth } from '@/store/auth-store';

/**
 * Shown right after signing in with a password someone else set (the default
 * admin/admin123, a new client account, or an admin reset). Saving it flips the
 * route guard into the app.
 */
export default function SetPassword() {
  const theme = useTheme();
  const { user, setOwnPassword, logout } = useAuth();
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSave = async () => {
    if (busy) return;
    if (!next) return setError('Enter a new password');
    if (next !== confirm) return setError('The passwords don’t match');
    setBusy(true);
    const err = await setOwnPassword(next);
    if (err) {
      setError(err);
      setBusy(false);
    }
  };

  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setError(null);
  };

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={[styles.icon, { backgroundColor: theme.tint }]}>
          <Icon name={Icons.key} size={34} color={theme.onTint} />
        </View>
        <ThemedText type="title2" style={styles.center}>
          Choose Your Password
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {user?.role === 'admin'
            ? 'You signed in with the default admin password. Pick your own so nobody else can get in.'
            : 'Your password was set by the admin. Pick your own so only you know it.'}
        </ThemedText>
      </View>

      <Section
        title={user ? `@${user.username}` : undefined}
        footer={error ?? `At least ${MIN_PASSWORD_LENGTH} characters.`}
        footerColor={error ? theme.red : undefined}>
        <Field
          label="New"
          placeholder="New password"
          value={next}
          onChangeText={edit(setNext)}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          autoFocus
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

      <Button label={busy ? 'Saving…' : 'Save Password'} icon={Icons.lock} onPress={onSave} disabled={busy} />
      <Button label="Sign Out" variant="tinted" onPress={logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.six, paddingHorizontal: Spacing.three },
  icon: {
    width: 68,
    height: 68,
    borderRadius: Radius.large,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  center: { textAlign: 'center' },
});
