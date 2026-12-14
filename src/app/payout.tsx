import { PayoutSummary } from '@/components/payout-summary';
import { NavBar, Screen } from '@/components/ui';

/** The payout on its own page. Fund shows the same thing on the page. */
export default function Payout() {
  return (
    <Screen header={<NavBar title="Payout" backLabel="Fund" />}>
      <PayoutSummary />
    </Screen>
  );
}
