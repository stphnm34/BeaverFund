import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme as useSystemScheme } from 'react-native';

/** Light/dark choice, saved on this device. 'system' follows the phone or browser. */
export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'beaverfi:theme';

interface ThemeStore {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
  /** What's actually shown. */
  scheme: 'light' | 'dark';
}

const ThemeContext = createContext<ThemeStore | null>(null);

export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const system = useSystemScheme() === 'dark' ? 'dark' : 'light';
  const [preference, setPref] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setPref(v);
      })
      .catch(() => {});
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    AsyncStorage.setItem(KEY, p).catch(() => {});
  }, []);

  const scheme = preference === 'system' ? system : preference;
  const value = useMemo(() => ({ preference, setPreference, scheme }), [preference, setPreference, scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference(): ThemeStore {
  const store = useContext(ThemeContext);
  if (!store) throw new Error('useThemePreference must be used inside <ThemePreferenceProvider>');
  return store;
}

/** The colour scheme to draw with: the user's choice, or the system's. */
export function useAppColorScheme(): 'light' | 'dark' {
  return useThemePreference().scheme;
}
