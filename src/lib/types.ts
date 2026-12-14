import type { DayKey } from './dates';
import type { Centavos } from './money';

/**
 * How often something is due.
 * semimonthly = twice a month (the 15th and the last day of the month).
 */
export type Frequency = 'weekly' | 'semimonthly' | 'monthly';

/** Interest rate in basis points: 500 = 5%. Avoids floating-point errors. */
export type RateBps = number;

/** The fund's rules. Only the treasurer edits these. */
export interface FundSettings {
  name: string;
  /** When the fund term starts and when the payout happens. */
  startDate: DayKey;
  endDate: DayKey;

  /** Deposit schedule and default amount per member. */
  depositSchedule: Frequency;
  depositWeekday: number; // 0 = Sun … 6 = Sat, for weekly
  depositMonthDay: number; // 1–31, for monthly
  depositAmount: Centavos;

  /** Defaults for new loans. Each loan keeps its own copy. */
  interestRateBps: RateBps; // per month, flat on the amount borrowed
  lateFine: Centavos; // per loan payment not fully paid on time
  graceDays: number; // days after the due date before the fine applies
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  joinDate: DayKey;
  /** Expected deposit per period for this member. */
  depositAmount: Centavos;
  createdAt: string;
}

export interface Deposit {
  id: string;
  memberId: string;
  amount: Centavos;
  date: DayKey;
  note: string;
  createdAt: string;
}

export type Borrower =
  | { kind: 'member'; memberId: string }
  /** Non-members can borrow only with a member as co-maker (guarantor). */
  | { kind: 'outsider'; name: string; phone: string; comakerId: string };

export interface Loan {
  id: string;
  borrower: Borrower;
  principal: Centavos;
  /** Copied from the fund settings when the loan was made. */
  interestRateBps: RateBps;
  lateFine: Centavos;
  graceDays: number;
  months: number;
  payEvery: 'monthly' | 'semimonthly';
  releaseDate: DayKey;
  note: string;
  createdAt: string;
}

export interface LoanPayment {
  id: string;
  loanId: string;
  amount: Centavos;
  date: DayKey;
  note: string;
  createdAt: string;
}

/**
 * Something a client asks the admin to record. Nothing changes in the fund
 * until the admin approves; approving creates the deposit, payment or loan.
 */
export interface FundRequest {
  id: string;
  kind: 'deposit' | 'payment' | 'loan';
  /** The client account that asked. */
  accountId: string;
  /** The member the request is for (the client's linked member). */
  memberId: string;
  /** For payments: the loan being paid. */
  loanId?: string;
  amount: Centavos;
  /** For loans: how many months to pay it back. */
  months?: number;
  /** When the client paid (deposit, payment) or asked (loan). */
  date: DayKey;
  note: string;
  /** For deposits: paid in cash, handed to the admin, so there's no receipt. */
  cash?: boolean;
  /** For deposits: the number on the receipt the client sent as proof. */
  reference?: string;
  /** The client typed the reference; it wasn't read from the picture. */
  referenceTyped?: boolean;
  /** The receipt, as a small picture (data URI). Dropped once the request is decided. */
  proof?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  decidedAt?: string;
  /** The deposit, payment or loan created on approval. */
  recordId?: string;
}
