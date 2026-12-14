import type { Member } from '@/lib/types';
import { useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** Who is signed in: admin or client, and (for clients) their linked fund member. */
export function useRole(): { isAdmin: boolean; member: Member | null } {
  const { user, isAdmin } = useAuth();
  const { members } = useAppStore();
  const member = user?.memberId ? (members.find((m) => m.id === user.memberId) ?? null) : null;
  return { isAdmin, member };
}

/** Whether a loan belongs to (or is co-made by) this member. */
export function isMembersLoan(
  loan: { borrower: { kind: 'member'; memberId: string } | { kind: 'outsider'; comakerId: string } },
  memberId: string | undefined,
): boolean {
  if (!memberId) return false;
  return loan.borrower.kind === 'member' ? loan.borrower.memberId === memberId : loan.borrower.comakerId === memberId;
}
