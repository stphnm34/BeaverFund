import { router } from 'expo-router';

import { Badge, Row } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { formatDue, formatShort, todayKey } from '@/lib/dates';
import type { LoanStatus } from '@/lib/fund';
import { formatPeso } from '@/lib/money';
import type { Loan, Member } from '@/lib/types';
import { borrowerName, memberName } from '@/store/app-store';

/** One loan in a list: who, what's next, what's left. */
export function LoanRow({
  loan,
  status,
  members,
  showPaid = false,
}: {
  loan: Loan;
  status: LoanStatus;
  members: Member[];
  /** Says how much of an unpaid loan is paid so far, instead of what's next. */
  showPaid?: boolean;
}) {
  const theme = useTheme();
  const today = todayKey();
  const via =
    loan.borrower.kind === 'outsider' ? ` · co-maker ${memberName(members, loan.borrower.comakerId)}` : '';

  let subtitle: string;
  if (status.fullyPaid) {
    subtitle = `${formatPeso(status.totalDue + status.fines)} paid in full${via}`;
  } else if (showPaid) {
    subtitle = `${formatPeso(status.paid)} of ${formatPeso(status.totalDue + status.fines)} paid${via}`;
  } else if (status.next) {
    const nextLeft = status.next.amount - status.next.covered;
    const when =
      status.next.dueDate < today
        ? `late since ${formatShort(status.next.dueDate)}`
        : `due ${formatDue(status.next.dueDate, today)}`;
    subtitle = `Next ${formatPeso(nextLeft)} ${when}${via}`;
  } else {
    subtitle = `Only fines left to pay${via}`;
  }

  const badge = status.fullyPaid ? (
    <Badge label="Paid" tone="green" />
  ) : showPaid ? (
    <Badge label="Unpaid" tone={status.overdueCount > 0 ? 'red' : 'orange'} />
  ) : status.overdueCount > 0 ? (
    <Badge label={`${status.overdueCount} late`} tone="red" />
  ) : status.next?.status === 'due-today' ? (
    <Badge label="Due today" tone="orange" />
  ) : undefined;

  return (
    <Row
      title={borrowerName(members, loan)}
      subtitle={subtitle}
      badge={badge}
      value={status.fullyPaid ? formatPeso(loan.principal) : formatPeso(status.remaining)}
      valueColor={status.overdueCount > 0 ? theme.red : theme.text}
      detail={status.fullyPaid ? 'borrowed' : 'left to pay'}
      onPress={() => router.push({ pathname: '/loan/[id]', params: { id: loan.id } })}
    />
  );
}
