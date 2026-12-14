import { useMemo } from 'react';

import { RequestRow } from '@/components/request-row';
import { NavBar, Row, Screen, Section } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import type { FundRequest } from '@/lib/types';
import { useAppStore } from '@/store/app-store';

/** Admin: client requests waiting for approval, then the ones already decided. */
export default function Requests() {
  const theme = useTheme();
  const { requests } = useAppStore();

  const newest = (a: FundRequest, b: FundRequest) => b.createdAt.localeCompare(a.createdAt);
  const pending = useMemo(() => requests.filter((r) => r.status === 'pending').sort(newest).reverse(), [requests]);
  const decided = useMemo(() => requests.filter((r) => r.status !== 'pending').sort(newest).slice(0, 20), [requests]);

  const row = (r: FundRequest) => <RequestRow key={r.id} request={r} />;

  return (
    <Screen header={<NavBar title="Requests" backLabel="Fund" />}>
      <Section
        title="Waiting for Approval"
        footer="Approving adds the deposit, payment or loan to the fund. Oldest first.">
        {pending.length === 0 ? <Row title="Nothing to approve" titleColor={theme.textSecondary} /> : pending.map(row)}
      </Section>

      {decided.length > 0 ? <Section title="Decided">{decided.map(row)}</Section> : null}
    </Screen>
  );
}
