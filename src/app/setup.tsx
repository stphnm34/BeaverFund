import { StyleSheet, View } from 'react-native';

import { Logo } from '@/components/logo';
import { SettingsForm } from '@/components/settings-form';
import { ThemedText } from '@/components/themed-text';
import { Button, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { Icons } from '@/lib/icons';
import { useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** First run: the treasurer sets up the fund's rules. */
export default function Setup() {
  const { setSettings } = useAppStore();
  const { isAdmin, logout } = useAuth();

  // Only the admin creates the fund; a client just waits.
  if (!isAdmin) {
    return (
      <Screen>
        <View style={styles.hero}>
          <ThemedText type="title2" style={styles.center}>
            The fund isn’t set up yet
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            Ask the admin to set it up, then sign in again.
          </ThemedText>
        </View>
        <Button label="Sign Out" variant="tinted" icon={Icons.signOut} onPress={logout} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.logo}>
          <Logo size={96} />
        </View>
        <ThemedText type="title1" style={styles.center}>
          Welcome to BeaverFund
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Track your group’s sinking fund: member deposits, loans, repayments and everyone’s payout.
        </ThemedText>
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.center}>
          Saved in the cloud for every member. You can change these rules anytime.
        </ThemedText>
      </View>

      {/* Saving flips the route guard and opens the fund dashboard. */}
      <SettingsForm submitLabel="Create Fund" onSubmit={setSettings} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.five, paddingHorizontal: Spacing.three },
  logo: { marginBottom: Spacing.two },
  center: { textAlign: 'center' },
});
