/**
 * Sinking fund calculations. Everything here is pure (no storage, no UI)
 * so it can be tested on its own.
 *
 * Rules:
 * - Interest is flat per month on the amount borrowed:
 *     interest = principal × rate × months
 * - The total (principal + interest) is split into equal payments.
 * - A payment is late when, by its due date plus grace days, the borrower
 *   has paid less than everything due up to and including that payment.
 *   Each late payment adds one fine.
 * - Fund earnings = interest + fines. They are split among members by how
 *   much each one deposited.
 * - Loan payments first pay back the amount borrowed. Anything above it
 *   counts as earnings collected.
 */

import { addDays, clampedKey, fromKey, type DayKey } from './dates';
import type { Centavos } from './money';
import type {
  Deposit,
  Frequency,
  FundSettings,
  Loan,
  LoanPayment,
  Member,
  RateBps,
} from './types';

// ---------------------------------------------------------------- schedules

/** The next date on a schedule, strictly after `after`. */
export function nextDueDate(
  schedule: Frequency,
  weekday: number,
  monthDay: number,
  after: DayKey,
): DayKey {
  const t = fromKey(after);
  const y = t.getFullYear();
  const m = t.getMonth();
  switch (schedule) {
    case 'weekly': {
      const ahead = (weekday - t.getDay() + 7) % 7 || 7;
      return addDays(after, ahead);
    }
    case 'semimonthly': {
      const fifteenth = clampedKey(y, m, 15);
      const lastDay = clampedKey(y, m, 31);
      if (after < fifteenth) return fifteenth;
      if (after < lastDay) return lastDay;
      return clampedKey(y, m + 1, 15);
    }
    case 'monthly': {
      const thisMonth = clampedKey(y, m, monthDay);
      return after < thisMonth ? thisMonth : clampedKey(y, m + 1, monthDay);
    }
  }
}

// --------------------------------------------------------------------- loans

export function loanInterest(principal: Centavos, rateBps: RateBps, months: number): Centavos {
  return Math.round((principal * rateBps * months) / 10_000);
}

export function installmentCount(loan: Pick<Loan, 'months' | 'payEvery'>): number {
  return loan.payEvery === 'semimonthly' ? loan.months * 2 : loan.months;
}

/** Due dates: monthly on the release day, or twice a month (15th and month-end) after release. */
export function loanDueDates(loan: Pick<Loan, 'months' | 'payEvery' | 'releaseDate'>): DayKey[] {
  const dates: DayKey[] = [];
  if (loan.payEvery === 'monthly') {
    const r = fromKey(loan.releaseDate);
    for (let i = 1; i <= loan.months; i++) {
      dates.push(clampedKey(r.getFullYear(), r.getMonth() + i, r.getDate()));
    }
  } else {
    let d = loan.releaseDate;
    for (let i = 0; i < loan.months * 2; i++) {
      d = nextDueDate('semimonthly', 0, 1, d);
      dates.push(d);
    }
  }
  return dates;
}

/** Splits a total into n equal payments; the last one absorbs the rounding. */
export function splitAmount(total: Centavos, n: number): Centavos[] {
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? total - base * (n - 1) : base));
}

export type InstallmentStatus = 'paid' | 'partial' | 'overdue' | 'due-today' | 'upcoming';

export interface Installment {
  number: number;
  dueDate: DayKey;
  amount: Centavos;
  /** How much of this payment has been covered so far. */
  covered: Centavos;
  status: InstallmentStatus;
  /** A fine was added because this payment was late. */
  fined: boolean;
}

export interface LoanStatus {
  interest: Centavos;
  /** principal + interest */
  totalDue: Centavos;
  fines: Centavos;
  paid: Centavos;
  /** totalDue + fines − paid (never below zero). */
  remaining: Centavos;
  installments: Installment[];
  /** First payment not yet fully covered. */
  next: Installment | null;
  overdueCount: number;
  fullyPaid: boolean;
}

export function loanStatus(loan: Loan, payments: LoanPayment[], today: DayKey): LoanStatus {
  const mine = payments.filter((p) => p.loanId === loan.id);
  const paid = mine.reduce((s, p) => s + p.amount, 0);
  const interest = loanInterest(loan.principal, loan.interestRateBps, loan.months);
  const totalDue = loan.principal + interest;
  const dates = loanDueDates(loan);
  const amounts = splitAmount(totalDue, dates.length);

  let cumulativeDue = 0;
  let fines = 0;
  let overdueCount = 0;
  const installments: Installment[] = dates.map((dueDate, i) => {
    const amount = amounts[i];
    const before = cumulativeDue;
    cumulativeDue += amount;

    // Payments are applied to installments in order.
    const covered = Math.max(0, Math.min(amount, paid - before));

    // Late fine: was everything up to this payment paid by the deadline?
    const deadline = addDays(dueDate, loan.graceDays);
    let fined = false;
    if (deadline < today) {
      const paidByDeadline = mine
        .filter((p) => p.date <= deadline)
        .reduce((s, p) => s + p.amount, 0);
      if (paidByDeadline < cumulativeDue) {
        fined = true;
        fines += loan.lateFine;
      }
    }

    let status: InstallmentStatus;
    if (covered >= amount) status = 'paid';
    else if (dueDate < today) status = 'overdue';
    else if (dueDate === today) status = 'due-today';
    else if (covered > 0) status = 'partial';
    else status = 'upcoming';
    if (status === 'overdue') overdueCount++;

    return { number: i + 1, dueDate, amount, covered, status, fined };
  });

  const remaining = Math.max(0, totalDue + fines - paid);
  return {
    interest,
    totalDue,
    fines,
    paid,
    remaining,
    installments,
    next: installments.find((x) => x.status !== 'paid') ?? null,
    overdueCount,
    fullyPaid: remaining === 0,
  };
}

export interface DueLoan {
  loan: Loan;
  /** A payment is past its due date, or only fines are left. */
  late: boolean;
  /** The oldest payment still owed; null when only fines are left. */
  dueDate: DayKey | null;
  /** To pay now: everything late with its fines, or the next payment. */
  amount: Centavos;
  unpaidFines: Centavos;
  /** The last day before the next late fine, if one is coming. */
  nextFine: DayKey | null;
}

/** Unpaid loans that are late or due within `days` days, the most urgent first. `unpaid` counts all unpaid loans. */
export function loansDue(
  loans: Loan[],
  payments: LoanPayment[],
  today: DayKey,
  days: number,
): { due: DueLoan[]; unpaid: number } {
  const until = addDays(today, days);
  const due: DueLoan[] = [];
  let unpaid = 0;
  for (const loan of loans) {
    const st = loanStatus(loan, payments, today);
    if (st.fullyPaid) continue;
    unpaid++;
    // Payments cover the installments first, so fines are what's left beyond them.
    const unpaidFines = Math.min(st.fines, st.remaining - Math.max(0, st.totalDue - st.paid));
    const open = st.installments.filter((x) => x.status !== 'paid');
    const behind = open.filter((x) => x.dueDate < today);
    const late = behind.length > 0 || open.length === 0;
    if (!late && open[0].dueDate > until) continue;
    const owed = (late ? behind : open.slice(0, 1)).reduce((sum, x) => sum + x.amount - x.covered, 0);
    const unfined = loan.lateFine > 0 ? behind.find((x) => !x.fined) : undefined;
    due.push({
      loan,
      late,
      dueDate: open[0]?.dueDate ?? null,
      amount: owed + unpaidFines,
      unpaidFines,
      nextFine: unfined ? addDays(unfined.dueDate, loan.graceDays) : null,
    });
  }
  due.sort((a, b) => Number(b.late) - Number(a.late) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
  return { due, unpaid };
}

// ------------------------------------------------------------------ members

export interface MemberStatus {
  deposited: Centavos;
  /** Deposits that should have been made by today. */
  expected: Centavos;
  /** expected − deposited, never below zero. */
  behind: Centavos;
}

/** Counts the deposit due dates from the member's join date up to today. */
export function expectedDepositCount(
  settings: FundSettings,
  joinDate: DayKey,
  today: DayKey,
): number {
  const from = joinDate > settings.startDate ? joinDate : settings.startDate;
  const until = today < settings.endDate ? today : settings.endDate;
  let count = 0;
  let d = addDays(from, -1); // so a due date on the join day itself counts
  for (;;) {
    d = nextDueDate(settings.depositSchedule, settings.depositWeekday, settings.depositMonthDay, d);
    if (d > until) break;
    count++;
  }
  return count;
}

export function memberStatus(
  member: Member,
  deposits: Deposit[],
  settings: FundSettings,
  today: DayKey,
): MemberStatus {
  const deposited = deposits
    .filter((d) => d.memberId === member.id)
    .reduce((s, d) => s + d.amount, 0);
  const expected = expectedDepositCount(settings, member.joinDate, today) * member.depositAmount;
  return { deposited, expected, behind: Math.max(0, expected - deposited) };
}

// --------------------------------------------------------------------- fund

export interface FundSummary {
  totalDeposits: Centavos;
  /** Money lent out (principal of all loans). */
  totalLent: Centavos;
  totalCollected: Centavos;
  /** deposits − lent + collected: the money the treasurer should be holding. */
  cashOnHand: Centavos;
  /** Still owed to the fund across all loans. */
  outstanding: Centavos;
  /** Interest already collected, without fines. Payments cover the amount borrowed first, then interest, then fines. */
  interestCollected: Centavos;
  /** Interest once every loan is paid, without fines. */
  interestExpected: Centavos;
  /** Interest + fines already collected. */
  earningsCollected: Centavos;
  /** Interest + fines once every loan is paid. */
  earningsExpected: Centavos;
  activeLoans: number;
  overdueLoans: number;
}

export function fundSummary(
  deposits: Deposit[],
  loans: Loan[],
  payments: LoanPayment[],
  today: DayKey,
): FundSummary {
  const totalDeposits = deposits.reduce((s, d) => s + d.amount, 0);
  let totalLent = 0;
  let totalCollected = 0;
  let outstanding = 0;
  let interestCollected = 0;
  let interestExpected = 0;
  let earningsCollected = 0;
  let earningsExpected = 0;
  let activeLoans = 0;
  let overdueLoans = 0;

  for (const loan of loans) {
    const st = loanStatus(loan, payments, today);
    totalLent += loan.principal;
    totalCollected += st.paid;
    outstanding += st.remaining;
    interestCollected += Math.max(0, Math.min(st.paid, st.totalDue) - loan.principal);
    interestExpected += st.interest;
    earningsCollected += Math.max(0, Math.min(st.paid, st.totalDue + st.fines) - loan.principal);
    earningsExpected += st.interest + st.fines;
    if (!st.fullyPaid) activeLoans++;
    if (st.overdueCount > 0) overdueLoans++;
  }

  return {
    totalDeposits,
    totalLent,
    totalCollected,
    cashOnHand: totalDeposits - totalLent + totalCollected,
    outstanding,
    interestCollected,
    interestExpected,
    earningsCollected,
    earningsExpected,
    activeLoans,
    overdueLoans,
  };
}

// ------------------------------------------------------------------- payout

export interface PayoutRow {
  member: Member;
  deposited: Centavos;
  /** deposited ÷ all deposits */
  share: number;
  /** Share of the earnings collected so far. */
  earnings: Centavos;
  /** Share of the earnings if every loan gets paid. */
  earningsIfAllPaid: Centavos;
  /** The member's own unpaid loans, taken out of their payout. */
  ownLoanBalance: Centavos;
  /** Unpaid loans of outsiders this member vouched for (not deducted, shown as a warning). */
  comakerBalance: Centavos;
  /** deposited + earnings − ownLoanBalance */
  payout: Centavos;
}

export function computePayout(
  members: Member[],
  deposits: Deposit[],
  loans: Loan[],
  payments: LoanPayment[],
  today: DayKey,
): { rows: PayoutRow[]; summary: FundSummary } {
  const summary = fundSummary(deposits, loans, payments, today);
  const statuses = new Map(loans.map((l) => [l.id, loanStatus(l, payments, today)]));

  const rows = members.map((member) => {
    const deposited = deposits
      .filter((d) => d.memberId === member.id)
      .reduce((s, d) => s + d.amount, 0);
    const share = summary.totalDeposits > 0 ? deposited / summary.totalDeposits : 0;
    let ownLoanBalance = 0;
    let comakerBalance = 0;
    for (const loan of loans) {
      const remaining = statuses.get(loan.id)!.remaining;
      if (loan.borrower.kind === 'member' && loan.borrower.memberId === member.id) {
        ownLoanBalance += remaining;
      } else if (loan.borrower.kind === 'outsider' && loan.borrower.comakerId === member.id) {
        comakerBalance += remaining;
      }
    }
    const earnings = Math.floor(summary.earningsCollected * share);
    return {
      member,
      deposited,
      share,
      earnings,
      earningsIfAllPaid: Math.floor(summary.earningsExpected * share),
      ownLoanBalance,
      comakerBalance,
      payout: deposited + earnings - ownLoanBalance,
    };
  });

  rows.sort((a, b) => b.deposited - a.deposited);
  return { rows, summary };
}

// -------------------------------------------------------------- formatting

export function formatRate(bps: RateBps): string {
  return `${(bps / 100).toFixed(2).replace(/\.?0+$/, '')}%`;
}

/** Parses "5", "2.5" or "2.5%" into basis points. */
export function parseRate(input: string): RateBps | null {
  const cleaned = input.replace(/%|\s/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const bps = Math.round(Number(cleaned) * 100);
  return bps <= 10_000 ? bps : null;
}

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: 'Weekly',
  semimonthly: 'Twice a month',
  monthly: 'Monthly',
};
