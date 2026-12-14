/**
 * Client requests: what approving one creates, and whether it still can be.
 * Pure helpers, no storage.
 */
import type { DayKey } from './dates';
import { loanStatus } from './fund';
import { formatPeso } from './money';
import { plainReference } from './reference';
import type { Deposit, FundRequest, FundSettings, Loan, LoanPayment } from './types';

export const REQUEST_LABEL: Record<FundRequest['kind'], string> = {
  deposit: 'Deposit',
  payment: 'Loan payment',
  loan: 'Loan',
};

export type Approval =
  | { ok: true; collection: 'deposits'; item: Deposit }
  | { ok: true; collection: 'payments'; item: LoanPayment }
  | { ok: true; collection: 'loans'; item: Loan }
  | { ok: false; error: string };

/**
 * The record approving `req` would create, or why it can't be approved.
 * Rules are checked again here because the fund may have changed since the
 * client asked (e.g. the loan was paid off in the meantime).
 */
export function approve(
  req: FundRequest,
  ctx: {
    settings: FundSettings;
    memberIds: Set<string>;
    deposits: Deposit[];
    loans: Loan[];
    payments: LoanPayment[];
    today: DayKey;
    newId: () => string;
  },
): Approval {
  if (req.status !== 'pending') return { ok: false, error: 'This request was already decided' };
  if (!ctx.memberIds.has(req.memberId)) return { ok: false, error: 'The member no longer exists' };
  const createdAt = new Date().toISOString();
  const note = req.reference || req.cash
    ? [req.cash ? 'Cash' : `Ref ${req.reference}`, req.note].filter(Boolean).join(' · ')
    : req.note
      ? `Request: ${req.note}`
      : 'From request';

  switch (req.kind) {
    case 'deposit':
      return {
        ok: true,
        collection: 'deposits',
        item: { id: ctx.newId(), memberId: req.memberId, amount: req.amount, date: req.date, note, createdAt },
      };

    case 'payment': {
      const loan = ctx.loans.find((l) => l.id === req.loanId);
      if (!loan) return { ok: false, error: 'The loan no longer exists' };
      const remaining = loanStatus(loan, ctx.payments, ctx.today).remaining;
      if (remaining <= 0) return { ok: false, error: 'This loan is already fully paid' };
      if (req.amount > remaining) return { ok: false, error: `Only ${formatPeso(remaining)} is left on this loan` };
      return {
        ok: true,
        collection: 'payments',
        item: { id: ctx.newId(), loanId: loan.id, amount: req.amount, date: req.date, note, createdAt },
      };
    }

    case 'loan': {
      // Same rule as the New Loan screen: only members who have deposited can borrow.
      if (!ctx.deposits.some((d) => d.memberId === req.memberId)) {
        return { ok: false, error: 'This member has no deposits yet, so they can’t borrow' };
      }
      const months = req.months ?? 1;
      return {
        ok: true,
        collection: 'loans',
        item: {
          id: ctx.newId(),
          borrower: { kind: 'member', memberId: req.memberId },
          principal: req.amount,
          interestRateBps: ctx.settings.interestRateBps,
          lateFine: ctx.settings.lateFine,
          graceDays: ctx.settings.graceDays,
          months,
          payEvery: 'monthly',
          // The money is released when the admin approves.
          releaseDate: ctx.today,
          note,
          createdAt,
        },
      };
    }
  }
}

/** Another request, not rejected, with the same reference number: the same receipt sent twice. */
export function sameReference(reference: string, requests: FundRequest[], exceptId?: string): FundRequest | undefined {
  const plain = plainReference(reference);
  return requests.find(
    (r) => r.id !== exceptId && r.status !== 'rejected' && !!r.reference && plainReference(r.reference) === plain,
  );
}

export const REQUEST_BADGE: Record<FundRequest['status'], { label: string; tone: 'orange' | 'green' | 'red' }> = {
  pending: { label: 'Waiting', tone: 'orange' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
};
