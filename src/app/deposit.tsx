import { useLocalSearchParams } from 'expo-router';

import { DepositForm } from '@/components/deposit-form';
import { goBack } from '@/lib/nav';

/** A deposit as a sheet: ?memberId=… to preselect, or ?id=… to edit one. Fund shows the same form on the page. */
export default function DepositSheet() {
  const params = useLocalSearchParams<{ id?: string; memberId?: string }>();
  return <DepositForm id={params.id} memberId={params.memberId} onSaved={() => goBack('/')} />;
}
