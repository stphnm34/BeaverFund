import { router, useLocalSearchParams } from 'expo-router';

import { LoanForm } from '@/components/loan-form';

/** A new loan as a sheet; ?memberId=… preselects the borrower. Fund shows the same form on the page. */
export default function NewLoanSheet() {
  const params = useLocalSearchParams<{ memberId?: string }>();
  return (
    <LoanForm
      memberId={params.memberId}
      onCreated={(id) => router.replace({ pathname: '/loan/[id]', params: { id } })}
    />
  );
}
