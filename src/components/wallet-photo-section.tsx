import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Photo } from '@/components/lifted-photo';
import { ThemedText } from '@/components/themed-text';
import { ActionRow, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Icons } from '@/lib/icons';
import { PHOTO_ASPECT, useWalletPhoto } from '@/store/wallet-photo';

/** Settings: choose the picture shown in the wallet on My Fund. */
export function WalletPhotoSection() {
  const theme = useTheme();
  const { photo, choose, remove } = useWalletPhoto();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onChoose = async () => {
    setBusy(true);
    setError(null);
    setError(await choose());
    setBusy(false);
  };

  return (
    <Section
      title="Wallet Picture"
      footer={error ?? 'Shown when you open a wallet on Fund or My Fund. Only you see it. Saved on this device only.'}
      footerColor={error ? theme.red : undefined}>
      <View style={styles.preview}>
        <View style={styles.picture}>
          <Photo photo={photo} />
        </View>
        <ThemedText themeColor="textSecondary" style={styles.words}>
          {photo ? 'This picture is in your wallet.' : 'The beaver stays in your wallet until you choose a picture.'}
        </ThemedText>
      </View>
      <ActionRow
        label={busy ? 'One moment…' : photo ? 'Change Picture' : 'Choose a Picture'}
        icon={Icons.picture}
        disabled={busy}
        onPress={onChoose}
      />
      {photo ? <ActionRow label="Remove Picture" destructive icon={Icons.trash} onPress={remove} /> : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three },
  picture: { width: 60, height: 60 / PHOTO_ASPECT, borderRadius: 8, overflow: 'hidden' },
  words: { flex: 1 },
});
