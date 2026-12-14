import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { onFundChange, supabase } from '@/lib/supabase';
import type { Deposit, FundRequest, FundSettings, Loan, LoanPayment, Member } from '@/lib/types';
import { useAuth } from '@/store/auth-store';

/**
 * The fund lives in Supabase (tables fund_settings and fund_records). The
 * admin reads every record; a client reads client_snapshot(), where other
 * people are anonymous. Changes show at once and are saved in the background;
 * every device reloads when the fund changes anywhere.
 */
/** Where the fund was kept before the cloud; read once by uploadLocalData(). */
export const LOCAL_FUND_KEY = 'beaverfi:fund';
const SCHEMA_VERSION = 1;
const COLLECTIONS = ['members', 'deposits', 'loans', 'payments', 'requests'] as const;

interface Collections {
  members: Member[];
  deposits: Deposit[];
  loans: Loan[];
  payments: LoanPayment[];
  requests: FundRequest[];
}
type CollectionName = keyof Collections;
type ItemOf<K extends CollectionName> = Collections[K][number];

interface PersistedData extends Collections {
  version: number;
  settings: FundSettings | null;
}

interface State extends PersistedData {
  loaded: boolean;
}

type Action =
  | { type: 'loaded'; data: PersistedData }
  | { type: 'setSettings'; settings: FundSettings }
  | { type: 'upsert'; collection: CollectionName; item: { id: string } }
  | { type: 'remove'; collection: CollectionName; id: string }
  | { type: 'reset' };

const EMPTY: PersistedData = {
  version: SCHEMA_VERSION,
  settings: null,
  members: [],
  deposits: [],
  loans: [],
  payments: [],
  requests: [],
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'loaded':
      return { ...action.data, loaded: true };
    case 'setSettings':
      return { ...state, settings: action.settings };
    case 'upsert': {
      const list = state[action.collection] as { id: string }[];
      const exists = list.some((x) => x.id === action.item.id);
      const next = exists ? list.map((x) => (x.id === action.item.id ? action.item : x)) : [...list, action.item];
      return { ...state, [action.collection]: next };
    }
    case 'remove': {
      const list = state[action.collection] as { id: string }[];
      return { ...state, [action.collection]: list.filter((x) => x.id !== action.id) };
    }
    case 'reset':
      return { ...EMPTY, loaded: true };
  }
}

const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

function fromParts(data: Partial<PersistedData>): PersistedData {
  return {
    version: SCHEMA_VERSION,
    settings: data.settings ?? null,
    members: asArray(data.members),
    deposits: asArray(data.deposits),
    loans: asArray(data.loans),
    payments: asArray(data.payments),
    requests: asArray(data.requests),
  };
}

/** Reads the fund as this user may see it. Throws when offline. */
async function fetchFund(isAdmin: boolean): Promise<PersistedData> {
  if (!isAdmin) {
    const { data, error } = await supabase.rpc('client_snapshot');
    if (error) throw error;
    return fromParts(data ?? {});
  }
  const [settings, records] = await Promise.all([
    supabase.from('fund_settings').select('data').eq('id', 1).maybeSingle(),
    supabase.from('fund_records').select('collection, data'),
  ]);
  if (settings.error) throw settings.error;
  if (records.error) throw records.error;
  const parts: Partial<Record<CollectionName, unknown[]>> = {};
  for (const r of records.data as { collection: CollectionName; data: unknown }[]) {
    (parts[r.collection] ??= []).push(r.data);
  }
  return fromParts({ ...parts, settings: (settings.data?.data as FundSettings) ?? null } as Partial<PersistedData>);
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

interface Store extends Collections {
  loaded: boolean;
  /** The last save that failed, until the next one works. */
  syncError: string | null;
  /** Admin: copies the fund saved on this device (before the cloud) to the server. */
  uploadLocalData: () => Promise<string>;
  settings: FundSettings | null;
  setSettings: (settings: FundSettings) => void;
  /** Adds the item, or replaces the one with the same id. */
  save: <K extends CollectionName>(collection: K, item: ItemOf<K>) => void;
  remove: (collection: CollectionName, id: string) => void;
  resetAll: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, { ...EMPTY, loaded: false });
  const [syncError, setSyncError] = useState<string | null>(null);
  const { user, isAdmin, loaded: authLoaded } = useAuth();
  const userId = user?.id ?? null;
  // Who the data in `state` was loaded for, so one user never sees another's view.
  const [owner, setOwner] = useState<string | null>(null);
  // The same, readable inside reload() without making it change on every load.
  const ownerRef = useRef<string | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await fetchFund(isAdmin);
      dispatch({ type: 'loaded', data });
      ownerRef.current = userId;
      setOwner(userId);
    } catch (e) {
      console.warn('BeaverFund: could not load the fund', e);
      setSyncError('Can’t reach the server. Check your connection, then reopen the app.');
      // Keep what's on screen; only start empty if nothing was loaded for this user yet.
      if (ownerRef.current !== userId) dispatch({ type: 'loaded', data: EMPTY });
      ownerRef.current = userId;
      setOwner(userId);
    }
  }, [userId, isAdmin]);

  useEffect(() => {
    if (!userId) return;
    // Load now (scheduled, not inside the effect itself), then on every change.
    let timer: ReturnType<typeof setTimeout> | undefined = setTimeout(reload, 0);
    // Many changes can arrive at once (e.g. approving a request): reload once.
    const unsubscribe = onFundChange(() => {
      clearTimeout(timer);
      timer = setTimeout(reload, 250);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [userId, reload]);

  /** Runs a server write; on failure, shows the error and reloads the truth. */
  const write = useCallback(
    async (run: () => PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await run();
      if (error) {
        console.warn('BeaverFund: could not save', error.message);
        setSyncError('A change couldn’t be saved. Check your connection and try again.');
        reload();
      } else setSyncError(null);
    },
    [reload],
  );

  const setSettings = useCallback(
    (settings: FundSettings) => {
      dispatch({ type: 'setSettings', settings });
      write(() =>
        supabase.from('fund_settings').upsert({ id: 1, data: settings, updated_at: new Date().toISOString() }),
      );
    },
    [write],
  );
  const save = useCallback(
    <K extends CollectionName>(collection: K, item: ItemOf<K>) => {
      dispatch({ type: 'upsert', collection, item });
      const row = { collection, id: item.id, data: item, updated_at: new Date().toISOString() };
      // Clients may only add requests (the database checks); the admin can add or replace anything.
      write(() => (isAdmin ? supabase.from('fund_records').upsert(row) : supabase.from('fund_records').insert(row)));
    },
    [write, isAdmin],
  );
  const remove = useCallback(
    (collection: CollectionName, id: string) => {
      dispatch({ type: 'remove', collection, id });
      write(() => supabase.from('fund_records').delete().eq('collection', collection).eq('id', id));
    },
    [write],
  );
  const resetAll = useCallback(() => {
    dispatch({ type: 'reset' });
    write(async () => {
      const r = await supabase
        .from('fund_records')
        .delete()
        .in('collection', [...COLLECTIONS]);
      if (r.error) return r;
      return supabase.from('fund_settings').delete().eq('id', 1);
    });
  }, [write]);

  const uploadLocalData = useCallback(async () => {
    if (!isAdmin) return 'Only the admin can upload';
    const raw = await AsyncStorage.getItem(LOCAL_FUND_KEY).catch(() => null);
    const local = raw ? fromParts(JSON.parse(raw) as Partial<PersistedData>) : null;
    if (!local || (!local.settings && COLLECTIONS.every((c) => local[c].length === 0)))
      return 'There’s no fund saved on this device.';
    const rows = COLLECTIONS.flatMap((c) =>
      (local[c] as { id: string }[]).map((item) => ({ collection: c, id: item.id, data: item })),
    );
    // Requests belonged to on-device logins, which don't exist on the server.
    const fundRows = rows.filter((r) => r.collection !== 'requests');
    if (local.settings) {
      const { error } = await supabase.from('fund_settings').upsert({ id: 1, data: local.settings });
      if (error) return error.message;
    }
    if (fundRows.length) {
      const { error } = await supabase.from('fund_records').upsert(fundRows);
      if (error) return error.message;
    }
    await reload();
    const count = (c: CollectionName) => local[c].length;
    return `Uploaded ${count('members')} members, ${count('deposits')} deposits, ${count('loans')} loans and ${count('payments')} payments.`;
  }, [isAdmin, reload]);

  // Signed out: nothing to load. Signed in: wait for this user's own data.
  const mine = userId !== null && owner === userId && state.loaded;
  const loaded = authLoaded && (userId === null || mine);
  const value = useMemo<Store>(
    () => ({
      ...(mine ? state : { ...EMPTY }),
      loaded,
      syncError,
      uploadLocalData,
      setSettings,
      save,
      remove,
      resetAll,
    }),
    [state, mine, loaded, syncError, uploadLocalData, setSettings, save, remove, resetAll],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAppStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useAppStore must be used inside <AppStoreProvider>');
  return store;
}

/** The fund settings; only call inside screens that render after setup. */
export function useSettings(): FundSettings {
  const { settings } = useAppStore();
  if (!settings) throw new Error('Fund is not set up yet');
  return settings;
}

/** Display name of a member, or a placeholder if they were removed. */
export function memberName(members: Member[], id: string): string {
  return members.find((m) => m.id === id)?.name ?? 'Unknown member';
}

/** Who borrowed: the member's name, or the outsider's name. */
export function borrowerName(members: Member[], loan: Loan): string {
  return loan.borrower.kind === 'member' ? memberName(members, loan.borrower.memberId) : loan.borrower.name;
}

/** Newest first by date, then by when it was entered. */
export function byNewest<T extends { date: string; createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date),
  );
}
