import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_ADMIN, emailFor, normalizeUsername, passwordError, type Account } from '@/lib/auth';
import { functionError, onFundChange, supabase } from '@/lib/supabase';

/**
 * Logins live in Supabase: passwords in Supabase Auth, names and roles in the
 * `profiles` table. Creating, resetting and deleting logins goes through the
 * `accounts` Edge Function (it needs the secret key the app never has).
 * Every action returns an error message, or null when it worked.
 */
interface AuthStore {
  loaded: boolean;
  /** Admin: every login. Client: just their own. */
  accounts: Account[];
  user: Account | null;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  changePassword: (current: string, next: string) => Promise<string | null>;
  /** Only while the user must change a password someone else set. */
  setOwnPassword: (next: string) => Promise<string | null>;
  /** Admin only. */
  createClient: (fields: {
    username: string;
    name: string;
    password: string;
    memberId?: string;
  }) => Promise<string | null>;
  /** Admin only: link a client account to a fund member, or unlink with null. */
  setAccountMember: (accountId: string, memberId: string | null) => Promise<string | null>;
  /** Admin only. The user must choose a new password at next sign-in. */
  resetPassword: (accountId: string, password: string) => Promise<string | null>;
  /** Admin only; can't remove yourself. */
  removeAccount: (accountId: string) => Promise<string | null>;
}

const AuthContext = createContext<AuthStore | null>(null);

interface ProfileRow {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'client';
  member_id: string | null;
  must_change_password: boolean;
  created_at: string;
}

function toAccount(p: ProfileRow): Account {
  return {
    id: p.id,
    username: p.username,
    name: p.name,
    role: p.role,
    ...(p.member_id ? { memberId: p.member_id } : {}),
    mustChangePassword: p.must_change_password,
    createdAt: p.created_at,
  };
}

const OFFLINE = 'Can’t reach the server. Check your internet connection.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);

  // Follow the Supabase session (restored on start, changed by sign-in/out).
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user.id ?? null);
      if (!data.session) setLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      if (!session) {
        setAccounts([]);
        setLoaded(true);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    // Row level security returns every profile to the admin, only their own to a client.
    const { data, error } = await supabase.from('profiles').select('*').order('created_at');
    if (error) {
      console.warn('BeaverFund: could not load accounts', error.message);
      setLoaded(true);
      return;
    }
    const list = (data as ProfileRow[]).map(toAccount);
    if (!list.some((a) => a.id === userId)) {
      // Signed in, but the login was deleted: sign out.
      await supabase.auth.signOut();
      return;
    }
    setAccounts(list);
    setLoaded(true);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    // Load now (scheduled, not inside the effect itself) and again whenever the fund changes.
    const first = setTimeout(refresh, 0);
    const unsubscribe = onFundChange(refresh);
    return () => {
      clearTimeout(first);
      unsubscribe();
    };
  }, [userId, refresh]);

  const user = accounts.find((a) => a.id === userId) ?? null;
  const isAdmin = user?.role === 'admin';

  const login = useCallback(async (username: string, password: string) => {
    const signIn = () => supabase.auth.signInWithPassword({ email: emailFor(username), password });
    let { error } = await signIn();
    // First run: the admin login doesn't exist yet. Ask the server to create it.
    if (error && normalizeUsername(username) === DEFAULT_ADMIN.username && password === DEFAULT_ADMIN.password) {
      const { data } = await supabase.functions.invoke('accounts', { body: { action: 'bootstrap' } });
      if (data?.created) ({ error } = await signIn());
    }
    if (!error) return null;
    if (error.status === 400 || /invalid/i.test(error.message)) return 'Wrong username or password';
    return error.message || OFFLINE;
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const savePassword = useCallback(
    async (next: string) => {
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) {
        if (/different|same/i.test(error.message)) return 'Choose a password different from the current one';
        return error.message;
      }
      await supabase.rpc('password_changed');
      await refresh();
      return null;
    },
    [refresh],
  );

  const changePassword = useCallback(
    async (current: string, next: string) => {
      if (!user) return 'Not signed in';
      const err = passwordError(next);
      if (err) return err;
      const { error } = await supabase.auth.signInWithPassword({ email: emailFor(user.username), password: current });
      if (error) return 'Current password is wrong';
      return savePassword(next);
    },
    [user, savePassword],
  );

  const setOwnPassword = useCallback(
    async (next: string) => {
      if (!user) return 'Not signed in';
      if (!user.mustChangePassword) return 'Use Change Password in Settings';
      const err = passwordError(next);
      if (err) return err;
      const result = await savePassword(next);
      return result === 'Choose a password different from the current one'
        ? 'Choose a password different from the one you were given'
        : result;
    },
    [user, savePassword],
  );

  /** Calls the admin-only `accounts` Edge Function. */
  const callAccounts = useCallback(
    async (body: Record<string, unknown>) => {
      const { error } = await supabase.functions.invoke('accounts', { body });
      if (error) return functionError(error);
      await refresh();
      return null;
    },
    [refresh],
  );

  const createClient = useCallback(
    async (fields: { username: string; name: string; password: string; memberId?: string }) =>
      isAdmin ? callAccounts({ action: 'create', ...fields }) : 'Only an admin can create accounts',
    [isAdmin, callAccounts],
  );

  const resetPassword = useCallback(
    async (accountId: string, password: string) =>
      isAdmin ? callAccounts({ action: 'reset', accountId, password }) : 'Only an admin can reset passwords',
    [isAdmin, callAccounts],
  );

  const removeAccount = useCallback(
    async (accountId: string) =>
      !isAdmin || accountId === userId
        ? 'You can’t remove this account'
        : callAccounts({ action: 'delete', accountId }),
    [isAdmin, userId, callAccounts],
  );

  const setAccountMember = useCallback(
    async (accountId: string, memberId: string | null) => {
      if (!isAdmin) return 'Only an admin can link accounts';
      // Show it straight away; the server confirms.
      setAccounts((list) =>
        list.map((a) => {
          if (a.id !== accountId) return a;
          const { memberId: _old, ...rest } = a;
          return memberId ? { ...rest, memberId } : rest;
        }),
      );
      const { error } = await supabase.from('profiles').update({ member_id: memberId }).eq('id', accountId);
      if (error) {
        await refresh();
        return error.message;
      }
      return null;
    },
    [isAdmin, refresh],
  );

  const value = useMemo<AuthStore>(
    () => ({
      loaded,
      accounts,
      user,
      isAdmin,
      login,
      logout,
      changePassword,
      setOwnPassword,
      createClient,
      setAccountMember,
      resetPassword,
      removeAccount,
    }),
    [
      loaded,
      accounts,
      user,
      isAdmin,
      login,
      logout,
      changePassword,
      setOwnPassword,
      createClient,
      setAccountMember,
      resetPassword,
      removeAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthStore {
  const store = useContext(AuthContext);
  if (!store) throw new Error('useAuth must be used inside <AuthProvider>');
  return store;
}
