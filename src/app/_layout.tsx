import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { AppStoreProvider, useAppStore } from '@/store/app-store';
import { AuthProvider, useAuth } from '@/store/auth-store';
import { PersonalStoreProvider } from '@/store/personal-store';
import { ThemePreferenceProvider, useAppColorScheme } from '@/store/theme-store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemePreferenceProvider>
        <ThemedRoot />
      </ThemePreferenceProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

/** Everything below the theme choice, drawn in the chosen light or dark colours. */
function ThemedRoot() {
  const scheme = useAppColorScheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: Colors[scheme].tint,
      background: Colors[scheme].background,
      card: Colors[scheme].cell,
      border: Colors[scheme].separator,
      text: Colors[scheme].text,
    },
  };

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppStoreProvider>
          <PersonalStoreProvider>
            <ThemeProvider value={navTheme}>
              <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
              <RootNavigator />
            </ThemeProvider>
          </PersonalStoreProvider>
        </AppStoreProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { loaded, settings } = useAppStore();
  const auth = useAuth();
  // Signed in with a password someone else set: choose your own first.
  const mustChange = !!auth.user?.mustChangePassword;
  const signedIn = auth.user !== null && !mustChange;
  const ready = settings !== null;
  const allLoaded = loaded && auth.loaded;

  useEffect(() => {
    if (allLoaded) SplashScreen.hideAsync();
  }, [allLoaded]);

  if (!allLoaded) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Signed in and the fund is set up: the whole app. */}
      <Stack.Protected guard={signedIn && ready}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="change-password" options={{ presentation: 'modal' }} />
        {/* Clients ask; the admin approves (see requests/). */}
        <Stack.Screen name="request" options={{ presentation: 'modal' }} />
        {/* Members, loans, payout and anything that writes fund records: admin only. */}
        <Stack.Protected guard={auth.isAdmin}>
          <Stack.Screen name="member/[id]" />
          <Stack.Screen name="loan/[id]" />
          <Stack.Screen name="payout" />
          <Stack.Screen name="requests/index" />
          <Stack.Screen name="requests/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="member/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="loan/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="deposit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="payment" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        {/* Personal fund: each signed-in user's own savings and loans. */}
        <Stack.Screen name="personal/loan/[id]" />
        <Stack.Screen name="personal/saving" options={{ presentation: 'modal' }} />
        <Stack.Screen name="personal/loan/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="personal/repay" options={{ presentation: 'modal' }} />
        <Stack.Screen name="personal/goal" options={{ presentation: 'modal' }} />
        {/* Account management is for the admin only. */}
        <Stack.Protected guard={auth.isAdmin}>
          <Stack.Screen name="accounts/index" />
          <Stack.Screen name="accounts/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="accounts/[id]" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack.Protected>
      {/* Signed in, but the fund isn't set up yet. */}
      <Stack.Protected guard={signedIn && !ready}>
        <Stack.Screen name="setup" />
      </Stack.Protected>
      <Stack.Protected guard={mustChange}>
        <Stack.Screen name="set-password" />
      </Stack.Protected>
      <Stack.Protected guard={auth.user === null}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}
