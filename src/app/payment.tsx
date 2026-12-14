import { useLocalSearchParams } from 'expo-router';

import { PaymentForm } from '@/components/payment-form';
import { goBack } from '@/lib/nav';

/** A loan payment as a sheet: ?loanId=… to preselect, or ?id=… to edit one. Fund shows the same form on the page. */
export default function PaymentSheet() {
  const params = useLocalSearchParams<{ id?: string; loanId?: string }>();
  return <PaymentForm id={params.id} loanId={params.loanId} onSaved={() => goBack('/')} />;
}
