import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BankLogo, findLogo } from '@/components/bank-logo';
import { FormFrame } from '@/components/form-frame';
import { ThemedText } from '@/components/themed-text';
import { ActionRow, Field, Section } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { CARD, type Finish } from '@/constants/wallet-cards';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { Icons } from '@/lib/icons';
import { parsePeso, toInputText } from '@/lib/money';
import { newId } from '@/store/app-store';
import { usePersonal } from '@/store/personal-store';

const PLACES: { name: string; finish: Finish }[] = [
  { name: 'GCash', finish: 'blue' },
  { name: 'Maya', finish: 'green' },
  { name: 'GoTyme', finish: 'teal' },
  { name: 'Bank', finish: 'wine' },
  { name: 'Cash', finish: 'copper' },
];
const COLORS: { finish: Finish; label: string }[] = [
  { finish: 'blue', label: 'Blue' },
  { finish: 'teal', label: 'Teal' },
  { finish: 'green', label: 'Green' },
  { finish: 'gold', label: 'Gold' },
  { finish: 'copper', label: 'Copper' },
  { finish: 'wine', label: 'Wine red' },
  { finish: 'steel', label: 'Black' },
];

/** Adds or changes a card in the My Fund wallet: a place where the user keeps money, and how much is there. */
export function MoneyCardForm({
  id,
  onSaved,
  onClose,
}: {
  /** The card to change; leave out to add a new one. */
  id?: string;
  /** Gets the card's id, or null when it was removed. */
  onSaved: (id: string | null) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { cards, saveCard, removeCard } = usePersonal();
  const existing = id ? cards.find((c) => c.id === id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(toInputText(existing?.amount ?? 0));
  const [finish, setFinish] = useState<Finish>(existing?.finish ?? 'blue');
  const [showErrors, setShowErrors] = useState(false);

  const trimmed = name.trim();
  const empty = /^[0.,\s]*$/.test(amount);
  const amountValue = empty ? 0 : parsePeso(amount);
  const errors = {
    name: !trimmed
      ? 'Enter a name, e.g. GCash'
      : cards.some((c) => c.id !== existing?.id && c.name.toLowerCase() === trimmed.toLowerCase())
        ? 'You already have a card with this name'
        : undefined,
    amount: amountValue === null ? 'Enter an amount, e.g. 1500' : undefined,
  };

  const onSave = () => {
    if (errors.name || amountValue === null) return setShowErrors(true);
    const now = new Date().toISOString();
    const cardId = existing?.id ?? newId();
    saveCard({
      id: cardId,
      name: trimmed,
      amount: amountValue,
      finish,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    onSaved(cardId);
  };

  const onRemove = async () => {
    if (!existing) return;
    if (await confirmAction(`Remove ${existing.name}?`, 'Only the card goes. Your savings stay the same.', 'Remove')) {
      removeCard(existing.id);
      onSaved(null);
    }
  };

  return (
    <FormFrame
      title={existing ? 'Edit Card' : 'Add a Card'}
      doneLabel={existing ? 'Save Card' : 'Add Card'}
      onDone={onSave}
      onClose={onClose}>
      {existing ? null : (
        <View style={styles.places}>
          {PLACES.map((p) => {
            const picked = trimmed === p.name;
            return (
              <Pressable
                key={p.name}
                accessibilityRole="button"
                accessibilityLabel={p.name}
                aria-pressed={picked}
                onPress={() => {
                  setName(p.name);
                  setFinish(p.finish);
                }}
                style={({ pressed }) => [
                  styles.place,
                  { backgroundColor: picked ? theme.tint : theme.fill },
                  pressed && styles.pressed,
                ]}>
                {findLogo(p.name) ? (
                  <BankLogo name={p.name} height={24} />
                ) : (
                  <ThemedText type="subheadline" style={[styles.bold, picked && { color: theme.background }]}>
                    {p.name}
                  </ThemedText>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
      <Section footer="Only you can see this. You update the amount yourself: it isn’t connected to a real account, and it isn’t added to your savings.">
        <Field
          label="Name"
          placeholder="e.g. GCash"
          value={name}
          onChangeText={setName}
          maxLength={20}
          error={showErrors ? errors.name : undefined}
        />
        <Field
          label="Money there"
          prefix="₱"
          placeholder="0"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          error={showErrors ? errors.amount : undefined}
        />
      </Section>
      <View style={styles.colors}>
        {COLORS.map((c) => (
          <Pressable
            key={c.finish}
            accessibilityRole="button"
            accessibilityLabel={`${c.label} card`}
            aria-pressed={finish === c.finish}
            onPress={() => setFinish(c.finish)}
            style={[styles.color, { borderColor: finish === c.finish ? theme.tint : 'transparent' }]}>
            <Image source={CARD[c.finish].source} style={styles.swatch} contentFit="cover" />
          </Pressable>
        ))}
      </View>
      {existing ? (
        <Section>
          <ActionRow label="Remove Card" destructive icon={Icons.trash} onPress={onRemove} />
        </Section>
      ) : null}
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  place: {
    flexGrow: 1,
    minWidth: '28%',
    height: 42,
    borderRadius: 21,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bold: { fontWeight: 600 },
  pressed: { opacity: 0.6 },
  colors: { flexDirection: 'row', justifyContent: 'center', gap: 2 },
  color: { flex: 1, maxWidth: 62, borderWidth: 2, borderRadius: 10, padding: 3 },
  swatch: { width: '100%', aspectRatio: 1.5, borderRadius: 5 },
});
