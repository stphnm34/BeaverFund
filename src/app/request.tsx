import { router, useLocalSearchParams } from 'expo-router';

import { RequestForm } from '@/components/request-form';
import { goBack } from '@/lib/nav';
import type { FundRequest } from '@/lib/types';
import { useAuth } from '@/store/auth-store';

/** A request to the admin, as a sheet (?kind=deposit|payment|loan). My Fund shows the same form on the page. */
export default function RequestSheet() {
  const { isAdmin } = useAuth();
  const params = useLocalSearchParams<{ kind?: FundRequest['kind'] }>();
  const kind: FundRequest['kind'] = params.kind === 'payment' || params.kind === 'loan' ? params.kind : 'deposit';
  return (
    <RequestForm
      kind={kind}
      onSent={(sent) => {
        // The admin approves loan requests on the Loans tab; clients see the answer on My Fund.
        if (sent && kind === 'loan' && isAdmin) router.dismissTo({ pathname: '/loans', params: { tab: 'requests' } });
        else goBack('/personal');
      }}
    />
  );
}
