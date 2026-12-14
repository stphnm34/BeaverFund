import { router } from 'expo-router';
import { useMemo } from 'react';

import { Row, Section } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { addDays, diffDays, formatDue, formatRelative, formatShort, todayKey } from '@/lib/dates';
import { loansDue, type DueLoan } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { useAmounts } from '@/store/amounts-store';
import { borrowerName, useAppStore } from '@/store/app-store';

/** Payments due this many days from now are shown too, so the admin can remind people. */
const SOON = 7;
const MAX_ROWS = 6;

/** Admin, on Fund: who has to pay now. Late loans first, then today's, then the next days'. */
export function LoansDue() {
  const theme = useTheme();
  const { peso } = useAmounts();
  const { members, loans, payments } = useAppStore();
  const today = todayKey();
  const { due, unpaid } = useMemo(() => loansDue(loans, payments, today, SOON), [loans, payments, today]);

  if (unpaid === 0) return null;
  const late = due.filter((d) => d.late);
  const lateTotal = late.reduce((sum, d) => sum + d.amount, 0);

  const describe = ({ loan, late: isLate, dueDate, unpaidFines, nextFine }: DueLoan) => {
    if (!dueDate) return 'Only the late fines are left';
    if (!isLate) return dueDate === today ? 'Has to pay today' : `Due ${formatDue(dueDate, today)}`;
    return [
      `Since ${formatShort(dueDate)}`,
      unpaidFines > 0 ? `${peso(unpaidFines)} in fines` : '',
      nextFine ? `${peso(loan.lateFine)} fine after ${formatShort(nextFine)}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
  // Under the amount, not beside the name, so the name fits on narrow phones.
  const when = ({ late: isLate, dueDate }: DueLoan) => {
    if (!dueDate) return 'fines';
    const days = Math.abs(diffDays(dueDate, today));
    if (isLate) return `${days} ${days === 1 ? 'day' : 'days'} late`;
    return days === 0 ? 'due today' : days === 1 ? 'tomorrow' : `in ${days} days`;
  };

  return (
    <Section
      title="Loans Due"
      footer={
        late.length > 0
          ? `${late.length} ${late.length === 1 ? 'loan is' : 'loans are'} late: ${peso(lateTotal)} to collect. Tap one to record a payment.`
          : due.length > 0
            ? 'Nobody is late. Tap a loan to record a payment.'
            : undefined
      }
      footerColor={late.length > 0 ? theme.red : undefined}>
      {due.length === 0 ? (
        <Row
          icon={{ icon: { ios: 'checkmark', md: 'check' }, color: theme.green }}
          title="Nobody has to pay this week"
          subtitle={`No loan is late or due by ${formatRelative(addDays(today, SOON), today)}`}
        />
      ) : (
        due.slice(0, MAX_ROWS).map((d) => (
          <Row
            key={d.loan.id}
            icon={{ icon: d.late ? Icons.warning : Icons.clock, color: d.late ? theme.red : theme.orange }}
            title={borrowerName(members, d.loan)}
            subtitle={describe(d)}
            subtitleLines={3}
            value={peso(d.amount)}
            valueColor={d.late ? theme.red : theme.text}
            detail={when(d)}
            onPress={() => router.push({ pathname: '/loan/[id]', params: { id: d.loan.id } })}
          />
        ))
      )}
      {due.length > MAX_ROWS ? (
        <Row title={`See all ${due.length}`} titleColor={theme.tint} onPress={() => router.push('/loans')} />
      ) : null}
    </Section>
  );
}
