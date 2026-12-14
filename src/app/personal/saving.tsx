import { useLocalSearchParams } from 'expo-router';

import { SavingForm } from '@/components/saving-form';
import { goBack } from '@/lib/nav';

/** A savings entry as a sheet: ?id=… to edit one, or ?kind=in|out for a new one. */
export default function SavingSheet() {
  const params = useLocalSearchParams<{ id?: string; kind?: 'in' | 'out' }>();
  return (
    <SavingForm id={params.id} startAs={params.kind === 'out' ? 'out' : 'in'} onSaved={() => goBack('/personal')} />
  );
}
