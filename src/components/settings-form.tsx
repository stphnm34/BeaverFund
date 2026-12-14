import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, DateField, Field, Section, Segmented } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { isValidKey, todayKey, WEEKDAYS } from '@/lib/dates';
import { formatRate, FREQUENCY_LABELS, parseRate } from '@/lib/fund';
import { formatPeso, parsePeso, toInputText } from '@/lib/money';
import type { Frequency, FundSettings } from '@/lib/types';

function defaultSettings(): FundSettings {
  const today = todayKey();
  const year = Number(today.slice(0, 4));
  return {
    name: '',
    startDate: today,
    endDate: `${year}-12-15`,
    depositSchedule: 'semimonthly',
    depositWeekday: 5,
    depositMonthDay: 15,
    depositAmount: 50000, // ₱500
    interestRateBps: 500, // 5% per month
    lateFine: 5000, // ₱50
    graceDays: 0,
  };
}

/** The fund's rules. Used for first-time setup and in Settings. */
export function SettingsForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: FundSettings | null;
  submitLabel: string;
  onSubmit: (settings: FundSettings) => void;
}) {
  const start = initial ?? defaultSettings();
  const [name, setName] = useState(start.name);
  const [startDate, setStartDate] = useState(start.startDate);
  const [endDate, setEndDate] = useState(start.endDate);
  const [schedule, setSchedule] = useState<Frequency>(start.depositSchedule);
  const [weekday, setWeekday] = useState(String(start.depositWeekday));
  const [monthDay, setMonthDay] = useState(String(start.depositMonthDay));
  const [deposit, setDeposit] = useState(toInputText(start.depositAmount));
  const [rate, setRate] = useState(formatRate(start.interestRateBps).replace('%', ''));
  const [fine, setFine] = useState(toInputText(start.lateFine));
  const [grace, setGrace] = useState(String(start.graceDays));
  const [showErrors, setShowErrors] = useState(false);

  const depositValue = parsePeso(deposit);
  const rateValue = parseRate(rate);
  const fineValue = fine.trim() === '' ? 0 : parsePeso(fine);
  const graceValue = Number(grace);
  const monthDayValue = Number(monthDay);

  const errors = {
    name: name.trim() ? undefined : 'Give your fund a name',
    startDate: isValidKey(startDate) ? undefined : 'Use the format YYYY-MM-DD',
    endDate: !isValidKey(endDate)
      ? 'Use the format YYYY-MM-DD'
      : endDate <= startDate
        ? 'Must be after the start date'
        : undefined,
    monthDay:
      schedule === 'monthly' &&
      !(Number.isInteger(monthDayValue) && monthDayValue >= 1 && monthDayValue <= 31)
        ? 'Pick a day from 1 to 31'
        : undefined,
    deposit: depositValue ? undefined : 'Enter an amount, e.g. 500',
    rate: rateValue === null ? 'Enter a percent, e.g. 5 or 2.5' : undefined,
    fine: fineValue === null ? 'Enter an amount, or 0 for no fine' : undefined,
    grace:
      Number.isInteger(graceValue) && graceValue >= 0 && graceValue <= 60 ? undefined : 'Enter 0 to 60 days',
  };
  const valid = Object.values(errors).every((e) => !e);
  const err = (e?: string) => (showErrors ? e : undefined);

  const submit = () => {
    if (!valid) {
      setShowErrors(true);
      return;
    }
    onSubmit({
      name: name.trim(),
      startDate,
      endDate,
      depositSchedule: schedule,
      depositWeekday: Number(weekday),
      depositMonthDay: schedule === 'monthly' ? monthDayValue : start.depositMonthDay,
      depositAmount: depositValue!,
      interestRateBps: rateValue!,
      lateFine: fineValue ?? 0,
      graceDays: graceValue,
    });
  };

  const exampleInterest =
    rateValue !== null && rateValue > 0
      ? `Example: a ${formatPeso(1_000_000)} loan for 3 months earns ${formatPeso(
          Math.round((1_000_000 * rateValue * 3) / 10_000),
        )} in interest. `
      : '';

  return (
    <View style={styles.form}>
      <Section>
        <Field
          label="Fund name"
          placeholder="e.g. Office Savings Fund"
          value={name}
          onChangeText={setName}
          maxLength={40}
          error={err(errors.name)}
        />
      </Section>

      <Section title="Term" footer="Members receive their payout on the payout date.">
        <DateField label="Start date" value={startDate} onChange={setStartDate} error={err(errors.startDate)} />
        <DateField label="Payout date" value={endDate} onChange={setEndDate} error={err(errors.endDate)} />
      </Section>

      <Section
        title="Deposits"
        footer="Twice a month means the 15th and the last day of each month. You can set a different amount for each member.">
        <View style={styles.inset}>
          <Segmented
            options={(Object.keys(FREQUENCY_LABELS) as Frequency[]).map((f) => ({ value: f, label: FREQUENCY_LABELS[f] }))}
            value={schedule}
            onChange={setSchedule}
          />
        </View>
        {schedule === 'weekly' ? (
          <View style={styles.inset}>
            <Segmented
              options={WEEKDAYS.map((d, i) => ({ value: String(i), label: d }))}
              value={weekday}
              onChange={setWeekday}
            />
          </View>
        ) : null}
        {schedule === 'monthly' ? (
          <Field
            label="Day of month"
            keyboardType="number-pad"
            value={monthDay}
            onChangeText={setMonthDay}
            maxLength={2}
            error={err(errors.monthDay)}
          />
        ) : null}
        <Field
          label="Default amount"
          prefix="₱"
          keyboardType="decimal-pad"
          value={deposit}
          onChangeText={setDeposit}
          error={err(errors.deposit)}
        />
      </Section>

      <Section
        title="Loans"
        footer={`${exampleInterest}Interest is a flat monthly rate on the amount borrowed. Changes apply to new loans only.`}>
        <Field
          label="Interest per month"
          keyboardType="decimal-pad"
          suffix="%"
          value={rate}
          onChangeText={setRate}
          error={err(errors.rate)}
        />
        <Field
          label="Late fine"
          prefix="₱"
          keyboardType="decimal-pad"
          value={fine}
          onChangeText={setFine}
          error={err(errors.fine)}
        />
        <Field
          label="Grace period"
          keyboardType="number-pad"
          suffix="days"
          value={grace}
          onChangeText={setGrace}
          maxLength={2}
          error={err(errors.grace)}
        />
      </Section>

      <Button label={submitLabel} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.four },
  inset: { paddingHorizontal: Spacing.three, paddingVertical: 10 },
});
