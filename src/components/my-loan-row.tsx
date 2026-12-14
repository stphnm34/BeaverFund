import { Badge, Row } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { formatDue, formatShort, todayKey } from '@/lib/dates';
import type { LoanStatus } from '@/lib/fund';
import type { Loan } from '@/lib/types';
import { useAmounts } from '@/store/amounts-store';

/** Client: one of their own loans from the fund. Read-only. `title` replaces the amount and date borrowed. */
export function MyLoanRow({ loan, status: s, title }: { loan: Loan; status: LoanStatus; title?: string }) {
  const theme = useTheme();
  const { peso } = useAmounts();
  const today = todayKey();
  return (
    <Row
      title={title ?? `${peso(loan.principal)} borrowed ${formatShort(loan.releaseDate)}`}
      subtitle={
        s.fullyPaid
          ? 'Paid in full'
          : s.next
            ? `Next ${peso(s.next.amount - s.next.covered)} ${s.next.dueDate < today ? `late since ${formatShort(s.next.dueDate)}` : `due ${formatDue(s.next.dueDate, today)}`}`
            : undefined
      }
      value={s.fullyPaid ? undefined : `${peso(s.remaining)} left`}
      valueColor={s.overdueCount > 0 ? theme.red : theme.text}
      badge={
        s.fullyPaid ? (
          <Badge label="Paid" tone="green" />
        ) : s.overdueCount > 0 ? (
          <Badge label="Late" tone="red" />
        ) : undefined
      }
    />
  );
}
