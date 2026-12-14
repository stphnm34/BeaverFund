import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SettingsForm } from '@/components/settings-form';
import { UploadLocalData } from '@/components/upload-local-data';
import { WalletPhotoSection } from '@/components/wallet-photo-section';
import { ActionRow, Badge, LargeTitle, Row, Screen, Section, Segmented } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { Icons } from '@/lib/icons';
import { useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';
import { useThemePreference } from '@/store/theme-store';

export default function Settings() {
  const theme = useTheme();
  const { preference, setPreference } = useThemePreference();
  const { settings, members, deposits, loans, payments, setSettings, resetAll } = useAppStore();
  const { user, isAdmin, accounts, logout } = useAuth();
  const [saved, setSaved] = useState(false);
  // Remount the form after saving so it shows the stored values.
  const [formKey, setFormKey] = useState(0);
  const clientCount = accounts.filter((a) => a.role === 'client').length;

  const onReset = async () => {
    const ok = await confirmAction(
      'Delete the whole fund?',
      `This removes the fund rules, ${members.length} members, ${deposits.length} deposits, ` +
        `${loans.length} loans and ${payments.length} payments for everyone. This can’t be undone.`,
      'Delete',
    );
    if (ok) resetAll();
  };

  const onSignOut = async () => {
    if (await confirmAction('Sign out?', 'You’ll need your password to sign in again.', 'Sign Out')) logout();
  };

  return (
    <Screen>
      <LargeTitle title="Settings" />

      <Section title="Account">
        <Row
          title={user?.name ?? ''}
          subtitle={user ? `@${user.username}` : undefined}
          icon={{ icon: Icons.person, color: isAdmin ? theme.orange : theme.tint }}
          badge={<Badge label={isAdmin ? 'Admin' : 'Client'} tone={isAdmin ? 'orange' : 'blue'} />}
        />
        <Row
          title="Change Password"
          icon={{ icon: Icons.key, color: theme.gray }}
          onPress={() => router.push('/change-password')}
        />
        {isAdmin ? (
          <Row
            title="Manage Accounts"
            value={`${clientCount} client${clientCount === 1 ? '' : 's'}`}
            icon={{ icon: Icons.accounts, color: theme.green }}
            onPress={() => router.push('/accounts')}
          />
        ) : null}
        <ActionRow label="Sign Out" destructive icon={Icons.signOut} onPress={onSignOut} />
      </Section>

      <UploadLocalData />

      <WalletPhotoSection />

      <Section title="Appearance" footer="System follows your phone or browser setting. Saved on this device.">
        <View style={styles.appearance}>
          <Segmented
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            value={preference}
            onChange={setPreference}
          />
        </View>
      </Section>

      {/* Fund rules and deleting the fund are for the admin only. */}
      {isAdmin ? (
        <>
          <SettingsForm
            key={formKey}
            initial={settings}
            submitLabel={saved ? 'Saved ✓' : 'Save Changes'}
            onSubmit={(s) => {
              setSettings(s);
              setSaved(true);
              setFormKey((k) => k + 1);
              setTimeout(() => setSaved(false), 2000);
            }}
          />

          <Section
            title="Data"
            footer="The fund is saved in the cloud, so every member’s phone shows the same records. Deleting it removes all members, deposits, loans, payments and requests for everyone. Logins and personal My Fund records stay.">
            <ActionRow label="Delete the Whole Fund" destructive icon={Icons.trash} onPress={onReset} />
          </Section>
        </>
      ) : (
        <Section footer="Only the admin can change the fund’s rules.">
          <Row title="Fund" value={settings?.name} />
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  appearance: { padding: Spacing.two },
});
