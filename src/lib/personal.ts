/**
 * Personal fund: one signed-in user's own savings and loans, separate from
 * the group fund. Pure helpers, no storage.
 */
import type { DayKey } from './dates';
import type { Centavos } from './money';
import type { Finish } from '@/constants/wallet-cards';

export interface SavingsEntry {
  id: string;
  /** in = money put into savings, out = money taken out. */
  kind: 'in' | 'out';
  amount: Centavos;
  date: DayKey;
  note: string;
  createdAt: string;
}

/** Money the user borrowed from someone. */
export interface PersonalLoan {
  id: string;
  lender: string;
  /** Total the user has to pay back (principal plus any agreed interest). */
  amount: Centavos;
  date: DayKey;
  /** Optional: when it should be fully paid. Empty string if none. */
  dueDate: DayKey | '';
  note: string;
  createdAt: string;
}

export interface Repayment {
  id: string;
  loanId: string;
  amount: Centavos;
  date: DayKey;
  note: string;
  createdAt: string;
}

/** A card the user added to their wallet: a place they keep money (GCash, a bank…). They type the amount themselves. */
export interface MoneyCard {
  id: string;
  name: string;
  amount: Centavos;
  finish: Finish;
  createdAt: string;
  updatedAt: string;
}

export interface PersonalData {
  version: number;
  /** Savings target, or 0 for none. */
  goal: Centavos;
  savings: SavingsEntry[];
  loans: PersonalLoan[];
  repayments: Repayment[];
  cards: MoneyCard[];
  /** For each wallet the user arranged: the order of its cards, back to front. */
  orders: Partial<Record<WalletName, string[]>>;
}

export type WalletName = 'fund' | 'mine';

export const EMPTY_PERSONAL: PersonalData = { version: 1, goal: 0, savings: [], loans: [], repayments: [], cards: [], orders: {} };

export function savingsBalance(savings: SavingsEntry[]): Centavos {
  return savings.reduce((sum, e) => sum + (e.kind === 'in' ? e.amount : -e.amount), 0);
}

export function loanPaid(loan: PersonalLoan, repayments: Repayment[]): Centavos {
  return repayments.filter((r) => r.loanId === loan.id).reduce((sum, r) => sum + r.amount, 0);
}

export function loanRemaining(loan: PersonalLoan, repayments: Repayment[]): Centavos {
  return Math.max(0, loan.amount - loanPaid(loan, repayments));
}

export function isOverdue(loan: PersonalLoan, repayments: Repayment[], today: DayKey): boolean {
  return !!loan.dueDate && loan.dueDate < today && loanRemaining(loan, repayments) > 0;
}

export function personalSummary(data: PersonalData) {
  const saved = savingsBalance(data.savings);
  const owed = data.loans.reduce((sum, l) => sum + loanRemaining(l, data.repayments), 0);
  const activeLoans = data.loans.filter((l) => loanRemaining(l, data.repayments) > 0).length;
  return { saved, owed, net: saved - owed, activeLoans };
}

/** AsyncStorage key for one account's personal fund. */
export const personalKey = (accountId: string) => `beaverfi:personal:${accountId}`;
