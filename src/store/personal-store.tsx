import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { EMPTY_PERSONAL, personalKey, type MoneyCard, type PersonalData, type WalletName } from '@/lib/personal';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/store/auth-store';

/**
 * The signed-in user's personal fund, in the `personal_records` table. The
 * database lets each user read and write only their own rows.
 */

type ListName = 'savings' | 'loans' | 'repayments';
type ItemOf<K extends ListName> = PersonalData[K][number];

interface PersonalStore extends PersonalData {
  loaded: boolean;
  setGoal: (goal: number) => void;
  /** Adds the item, or replaces the one with the same id. */
  save: <K extends ListName>(list: K, item: ItemOf<K>) => void;
  remove: (list: ListName, id: string) => void;
  /** Adds the wallet card, or replaces the one with the same id. */
  saveCard: (card: MoneyCard) => void;
  removeCard: (id: string) => void;
  setOrder: (wallet: WalletName, order: string[]) => void;
  /** Removes a loan together with its repayments. */
  removeLoan: (loanId: string) => void;
  /**
   * Copies this user's personal fund saved on this device (before the cloud,
   * under the same username) to the server. Returns how many entries, or null if none.
   */
  uploadLocalPersonal: () => Promise<number | null>;
}

const PersonalContext = createContext<PersonalStore | null>(null);

const GOAL_ID = 'goal';
/**
 * The table only takes the lists above, so wallet cards and the order of each
 * wallet's cards are kept in the 'goal' one, with ids that start with these.
 */
const CARD_ID = 'card:';
const ORDER_ID = 'order:';

interface Row {
  list: ListName | 'goal';
  id: string;
  data: unknown;
}

function fromRows(rows: Row[]): PersonalData {
  const d: PersonalData = { ...EMPTY_PERSONAL, savings: [], loans: [], repayments: [], cards: [], orders: {} };
  for (const r of rows) {
    if (r.list === 'goal' && r.id.startsWith(CARD_ID)) d.cards.push(r.data as MoneyCard);
    else if (r.list === 'goal' && r.id.startsWith(ORDER_ID))
      d.orders[r.id.slice(ORDER_ID.length) as WalletName] = (r.data as { cards: string[] }).cards;
    else if (r.list === 'goal') d.goal = Number((r.data as { value?: number })?.value) || 0;
    else (d[r.list] as unknown[]).push(r.data);
  }
  d.cards.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return d;
}

export function PersonalStoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // Whose data `data` is; null while loading, so one user never sees another's.
  const [owner, setOwner] = useState<string | null>(null);
  const [data, setData] = useState<PersonalData>(EMPTY_PERSONAL);

  const reload = useCallback(async () => {
    if (!userId) return;
    const { data: rows, error } = await supabase.from('personal_records').select('list, id, data');
    if (error) console.warn('BeaverFund: could not load personal fund', error.message);
    setData(error ? EMPTY_PERSONAL : fromRows(rows as Row[]));
    setOwner(userId);
  }, [userId]);

  useEffect(() => {
    // Scheduled, not run inside the effect itself.
    const first = setTimeout(reload, 0);
    return () => clearTimeout(first);
  }, [reload]);

  /** Saves in the background; on failure, reloads what the server has. */
  const write = useCallback(
    (run: () => PromiseLike<{ error: { message: string } | null }>) => {
      Promise.resolve(run()).then(({ error }) => {
        if (error) {
          console.warn('BeaverFund: could not save personal fund', error.message);
          reload();
        }
      });
    },
    [reload],
  );

  const upsertRow = useCallback(
    (list: Row['list'], id: string, item: unknown) =>
      write(() =>
        supabase
          .from('personal_records')
          .upsert({ owner: userId, list, id, data: item, updated_at: new Date().toISOString() }),
      ),
    [write, userId],
  );

  const setGoal = useCallback(
    (goal: number) => {
      setData((d) => ({ ...d, goal }));
      upsertRow('goal', GOAL_ID, { value: goal });
    },
    [upsertRow],
  );

  const save = useCallback(
    <K extends ListName>(list: K, item: ItemOf<K>) => {
      setData((d) => {
        const items = d[list] as { id: string }[];
        const next = items.some((x) => x.id === item.id)
          ? items.map((x) => (x.id === item.id ? item : x))
          : [...items, item];
        return { ...d, [list]: next };
      });
      upsertRow(list, item.id, item);
    },
    [upsertRow],
  );

  const remove = useCallback(
    (list: ListName, id: string) => {
      setData((d) => ({ ...d, [list]: (d[list] as { id: string }[]).filter((x) => x.id !== id) }));
      write(() => supabase.from('personal_records').delete().eq('list', list).eq('id', id));
    },
    [write],
  );

  const saveCard = useCallback(
    (card: MoneyCard) => {
      setData((d) => ({
        ...d,
        cards: d.cards.some((c) => c.id === card.id)
          ? d.cards.map((c) => (c.id === card.id ? card : c))
          : [...d.cards, card],
      }));
      upsertRow('goal', CARD_ID + card.id, card);
    },
    [upsertRow],
  );

  const removeCard = useCallback(
    (id: string) => {
      setData((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id) }));
      write(() => supabase.from('personal_records').delete().eq('list', 'goal').eq('id', CARD_ID + id));
    },
    [write],
  );

  const setOrder = useCallback(
    (wallet: WalletName, order: string[]) => {
      setData((d) => ({ ...d, orders: { ...d.orders, [wallet]: order } }));
      upsertRow('goal', ORDER_ID + wallet, { cards: order });
    },
    [upsertRow],
  );

  const removeLoan = useCallback(
    (loanId: string) => {
      const repaymentIds = data.repayments.filter((r) => r.loanId === loanId).map((r) => r.id);
      setData((d) => ({
        ...d,
        loans: d.loans.filter((l) => l.id !== loanId),
        repayments: d.repayments.filter((r) => r.loanId !== loanId),
      }));
      write(async () => {
        if (repaymentIds.length) {
          const r = await supabase.from('personal_records').delete().eq('list', 'repayments').in('id', repaymentIds);
          if (r.error) return r;
        }
        return supabase.from('personal_records').delete().eq('list', 'loans').eq('id', loanId);
      });
    },
    [write, data.repayments],
  );

  const uploadLocalPersonal = useCallback(async () => {
    if (!user) return null;
    try {
      // Before the cloud, logins were on the device with their own ids: match by username.
      const accounts = JSON.parse((await AsyncStorage.getItem('beaverfi:accounts')) ?? '[]') as {
        id: string;
        username: string;
      }[];
      const local = accounts.find((a) => a.username === user.username);
      if (!local) return null;
      const raw = await AsyncStorage.getItem(personalKey(local.id));
      if (!raw) return null;
      const d = JSON.parse(raw) as Partial<PersonalData>;
      const rows = (['savings', 'loans', 'repayments'] as const).flatMap((list) =>
        (Array.isArray(d[list]) ? (d[list] as { id: string }[]) : []).map((item) => ({
          owner: user.id,
          list,
          id: item.id,
          data: item,
        })),
      );
      if (typeof d.goal === 'number' && d.goal > 0)
        rows.push({ owner: user.id, list: 'goal' as never, id: GOAL_ID, data: { value: d.goal } as never });
      if (!rows.length) return null;
      const { error } = await supabase.from('personal_records').upsert(rows);
      if (error) throw error;
      await reload();
      return rows.length;
    } catch (e) {
      console.warn('BeaverFund: could not upload personal fund', e);
      return null;
    }
  }, [user, reload]);

  const mine = owner !== null && owner === userId;
  const value = useMemo<PersonalStore>(
    () => ({
      ...(mine ? data : EMPTY_PERSONAL),
      loaded: mine,
      setGoal,
      save,
      remove,
      saveCard,
      removeCard,
      setOrder,
      removeLoan,
      uploadLocalPersonal,
    }),
    [mine, data, setGoal, save, remove, saveCard, removeCard, setOrder, removeLoan, uploadLocalPersonal],
  );

  return <PersonalContext.Provider value={value}>{children}</PersonalContext.Provider>;
}

export function usePersonal(): PersonalStore {
  const store = useContext(PersonalContext);
  if (!store) throw new Error('usePersonal must be used inside <PersonalStoreProvider>');
  return store;
}
