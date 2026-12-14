import { useState } from 'react';

import { ActionRow, Field, Screen, Section, SheetHeader } from '@/components/ui';
import { parsePeso, toInputText } from '@/lib/money';
import { goBack } from '@/lib/nav';
import { usePersonal } from '@/store/personal-store';

/** Set or clear the personal savings goal. */
export default function GoalForm() {
  const { goal, setGoal } = usePersonal();
  const [amount, setAmount] = useState(toInputText(goal));
  const [showErrors, setShowErrors] = useState(false);
  const value = parsePeso(amount);
  const error = amount.trim() && !value ? 'Enter an amount, e.g. 20000' : undefined;

  const onSave = () => {
    if (error) return setShowErrors(true);
    setGoal(value ?? 0);
    goBack('/personal');
  };

  return (
    <Screen edges={['top', 'bottom']} header={<SheetHeader title="Savings Goal" onDone={onSave} />}>
      <Section footer="How much you want to save. Your progress shows on My Fund.">
        <Field
          label="Goal"
          prefix="₱"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          autoFocus
          error={showErrors ? error : undefined}
        />
      </Section>
      {goal > 0 ? (
        <Section>
          <ActionRow
            label="Remove Goal"
            destructive
            onPress={() => {
              setGoal(0);
              goBack('/personal');
            }}
          />
        </Section>
      ) : null}
    </Screen>
  );
}
