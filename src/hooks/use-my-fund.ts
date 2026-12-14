import { isMembersLoan, useRole } from '@/hooks/use-role';
import { todayKey } from '@/lib/dates';
import { loanStatus, memberStatus } from '@/lib/fund';
import { useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** The signed-in client's own part of the group fund. `member` is null until the admin links their account. */
export function useMyFund() {
  const settings = useSettings();
  const { deposits, loans, payments, requests } = useAppStore();
  const { user } = useAuth();
  const { member } = useRole();
  const today = todayKey();
  const withStatus = (list: typeof loans) =>
    list.map((loan) => ({ loan, status: loanStatus(loan, payments, today) }));

  // The member's own loans (not ones they co-made for someone else), unpaid first.
  const myLoans = withStatus(
    loans.filter((l) => l.borrower.kind === 'member' && isMembersLoan(l, member?.id)),
  ).sort(
    (a, b) =>
      Number(a.status.fullyPaid) - Number(b.status.fullyPaid) || b.loan.releaseDate.localeCompare(a.loan.releaseDate),
  );
  const myLoanIds = new Set(myLoans.map((x) => x.loan.id));

  return {
    member,
    settings,
    deposits: deposits.filter((d) => d.memberId === member?.id),
    status: member ? memberStatus(member, deposits, settings, today) : null,
    loans: myLoans,
    payments: payments.filter((p) => myLoanIds.has(p.loanId)),
    /** Still to pay back to the fund. */
    owed: myLoans.reduce((sum, x) => sum + x.status.remaining, 0),
    // Non-member loans this member vouched for that still have a balance.
    // If the borrower doesn't pay, the unpaid amount comes out of this member's payout.
    comaking: withStatus(
      loans.filter((l) => l.borrower.kind === 'outsider' && !!member && l.borrower.comakerId === member.id),
    ).filter((x) => !x.status.fullyPaid),
    requests: requests
      .filter((r) => r.accountId === user?.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 8),
  };
}
