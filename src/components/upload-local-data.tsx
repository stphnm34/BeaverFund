import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { ActionRow, Section } from '@/components/ui';
import { confirmAction } from '@/lib/confirm';
import { Icons } from '@/lib/icons';
import { LOCAL_FUND_KEY, useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';
import { usePersonal } from '@/store/personal-store';

/**
 * Shown only on a device that still has records from before the cloud:
 * copies them to the server once. The admin uploads the fund and their own
 * personal fund; a client uploads their personal fund.
 */
export function UploadLocalData() {
  const { isAdmin } = useAuth();
  const { uploadLocalData } = useAppStore();
  const { uploadLocalPersonal } = usePersonal();
  const [hasLocal, setHasLocal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getAllKeys()
      .then((keys) =>
        setHasLocal(keys.some((k) => (isAdmin && k === LOCAL_FUND_KEY) || k.startsWith('beaverfi:personal:'))),
      )
      .catch(() => {});
  }, [isAdmin]);

  if (!hasLocal) return null;

  const onUpload = async () => {
    const ok = await confirmAction(
      'Upload this device’s data?',
      isAdmin
        ? 'Members, deposits, loans and payments saved on this device are copied to the cloud, plus your own My Fund records. Records with the same id are replaced. Client logins aren’t copied: create them again in Manage Accounts.'
        : 'Your My Fund records saved on this device are copied to your cloud account.',
      'Upload',
    );
    if (!ok) return;
    setBusy(true);
    const fund = isAdmin ? await uploadLocalData() : null;
    const personal = await uploadLocalPersonal();
    setBusy(false);
    setResult(
      [fund, personal ? `Uploaded ${personal} My Fund entries.` : isAdmin ? null : 'No My Fund records found for you.']
        .filter(Boolean)
        .join(' '),
    );
  };

  return (
    <Section
      title="This Device"
      footer={
        result ??
        'This device has records saved before BeaverFund moved to the cloud. Upload them once so every phone sees them.'
      }>
      <ActionRow
        label={busy ? 'Uploading…' : 'Upload This Device’s Data'}
        icon={Icons.upload}
        onPress={onUpload}
        disabled={busy}
      />
    </Section>
  );
}
