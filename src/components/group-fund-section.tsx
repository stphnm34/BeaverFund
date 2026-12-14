import { MyRequestRow } from '@/components/request-row';
import { Badge, Row, Section } from '@/components/ui';
import { useMyFund } from '@/hooks/use-my-fund';
import { useTheme } from '@/hooks/use-theme';
import { formatDue, formatShort, todayKey } from '@/lib/dates';
import { Icons } from '@/lib/icons';
import { useAmounts } from '@/store/amounts-store';

/**
 * Client only, on My Fund: what needs their attention in the group fund.
 * Their deposits and loans are on the wallet's cards.
 */
export function GroupFundSection({ onDeposit }: { onDeposit: () => void }) {
  const theme = useTheme();
  const { peso } = useAmounts();
  const { member, status, comaking, requests } = useMyFund();
  const today = todayKey();

  if (!member || !status) {
    return (
      <Section>
        <Row
          icon={{ icon: Icons.warning, color: theme.orange }}
          title="Not linked yet"
          subtitle="Your account isn’t linked to a fund member yet. Ask the admin to link it."
          subtitleLines={3}
        />
      </Section>
    );
  }

  return (
    <>
      {status.behind > 0 ? (
        <Section>
          <Row
            icon={{ icon: Icons.clock, color: theme.orange }}
            title={`Behind by ${peso(status.behind)}`}
            subtitle="Already paid? Tap to tell the admin"
            onPress={onDeposit}
          />
        </Section>
      ) : null}

      {requests.length > 0 ? (
        <Section
          title="My Requests"
          footer={requests.some((r) => r.status === 'pending') ? 'Tap a waiting request to cancel it.' : undefined}>
          {requests.map((r) => (
            <MyRequestRow key={r.id} request={r} />
          ))}
        </Section>
      ) : null}

      {comaking.length > 0 ? (
        <Section
          title="Co-maker For"
          footer="You vouched for these loans. If they aren’t paid by payout day, the unpaid amount is taken from your payout.">
          {comaking.map(({ loan, status: s }) => (
            <Row
              key={loan.id}
              title={loan.borrower.kind === 'outsider' ? loan.borrower.name : 'Loan'}
              subtitle={
                s.next
                  ? `Next ${peso(s.next.amount - s.next.covered)} ${s.next.dueDate < today ? `late since ${formatShort(s.next.dueDate)}` : `due ${formatDue(s.next.dueDate, today)}`}`
                  : `${peso(loan.principal)} borrowed ${formatShort(loan.releaseDate)}`
              }
              value={`${peso(s.remaining)} left`}
              valueColor={s.overdueCount > 0 ? theme.red : theme.text}
              badge={s.overdueCount > 0 ? <Badge label="Late" tone="red" /> : undefined}
            />
          ))}
        </Section>
      ) : null}
    </>
  );
}
