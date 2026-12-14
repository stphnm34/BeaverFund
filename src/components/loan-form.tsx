import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FormFrame } from '@/components/form-frame';
import { DateField, Field, PickList, Row, Section, Segmented } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatShort, isValidKey, todayKey } from '@/lib/dates';
import {
  formatRate,
  fundSummary,
  installmentCount,
  loanDueDates,
  loanInterest,
  loanStatus,
  parseRate,
  splitAmount,
} from '@/lib/fund';
import { formatPeso, parsePeso } from '@/lib/money';
import type { Borrower, Loan } from '@/lib/types';
import { newId, useAppStore, useSettings } from '@/store/app-store';

/**
 * Admin: create a loan.
 * Give `onClose` to show it as part of a page instead of as a sheet.
 */
export function LoanForm({
  memberId: presetMember,
  onCreated,
  onClose,
}: {
  /** The borrower already chosen when the form opens. */
  memberId?: string;
  onCreated: (loanId: string) => void;
  onClose?: () => void;
}) {
  const theme = useTheme();
  const settings = useSettings();
  const { members, deposits, loans, payments, save } = useAppStore();
  const today = todayKey();

  // Rule: only members who have deposited can borrow or be a co-maker.
  const eligible = useMemo(() => {
    const withDeposits = new Set(deposits.map((d) => d.memberId));
    return members.filter((m) => withDeposits.has(m.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [members, deposits]);
  const preset = eligible.find((m) => m.id === presetMember)?.id ?? null;

  const [kind, setKind] = useState<Borrower['kind']>('member');
  const [memberId, setMemberId] = useState<string | null>(preset);
  const [outsiderName, setOutsiderName] = useState('');
  const [outsiderPhone, setOutsiderPhone] = useState('');
  const [comakerId, setComakerId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [months, setMonths] = useState('3');
  const [payEvery, setPayEvery] = useState<Loan['payEvery']>('monthly');
  const [releaseDate, setReleaseDate] = useState(today);
  const [rate, setRate] = useState(formatRate(settings.interestRateBps).replace('%', ''));
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const principal = parsePeso(amount);
  const monthsValue = Number(months);
  const rateValue = parseRate(rate);
  const monthsOk = Number.isInteger(monthsValue) && monthsValue >= 1 && monthsValue <= 36;

  const errors = {
    member: kind === 'member' && !memberId ? 'Choose who is borrowing' : undefined,
    outsiderName: kind === 'outsider' && !outsiderName.trim() ? 'Enter the borrower’s name' : undefined,
    comaker: kind === 'outsider' && !comakerId ? 'Choose a member as co-maker' : undefined,
    amount: principal ? undefined : 'Enter the amount to lend',
    months: monthsOk ? undefined : 'Enter 1 to 36 months',
    rate: rateValue === null ? 'Enter a percent, e.g. 5' : undefined,
    releaseDate: isValidKey(releaseDate) ? undefined : 'Use the format YYYY-MM-DD',
  };
  const valid = Object.values(errors).every((e) => !e);
  const err = (e?: string) => (showErrors ? e : undefined);

  const cash = fundSummary(deposits, loans, payments, today).cashOnHand;

  // Unpaid loans linked to the chosen member, shown as a heads-up.
  const relatedId = kind === 'member' ? memberId : comakerId;
  const relatedActive = relatedId
    ? loans.filter((l) => {
        const isRelated =
          (l.borrower.kind === 'member' && l.borrower.memberId === relatedId) ||
          (l.borrower.kind === 'outsider' && l.borrower.comakerId === relatedId);
        return isRelated && !loanStatus(l, payments, today).fullyPaid;
      }).length
    : 0;

  const preview =
    principal && monthsOk && rateValue !== null && isValidKey(releaseDate)
      ? (() => {
          const shape = { months: monthsValue, payEvery, releaseDate };
          const interest = loanInterest(principal, rateValue, monthsValue);
          const n = installmentCount(shape);
          const parts = splitAmount(principal + interest, n);
          return { interest, total: principal + interest, n, each: parts[0], firstDue: loanDueDates(shape)[0] };
        })()
      : null;

  const onCreate = () => {
    if (!valid) {
      setShowErrors(true);
      return;
    }
    const borrower: Borrower =
      kind === 'member'
        ? { kind: 'member', memberId: memberId! }
        : { kind: 'outsider', name: outsiderName.trim(), phone: outsiderPhone.trim(), comakerId: comakerId! };
    const id = newId();
    save('loans', {
      id,
      borrower,
      principal: principal!,
      interestRateBps: rateValue!,
      lateFine: settings.lateFine,
      graceDays: settings.graceDays,
      months: monthsValue,
      payEvery,
      releaseDate,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    });
    onCreated(id);
  };

  const amountFooter =
    principal && principal > cash
      ? `This is more than the cash on hand (${formatPeso(cash)}).`
      : `Cash on hand: ${formatPeso(cash)}`;

  return (
    <FormFrame title="New Loan" doneLabel={onClose ? 'Create Loan' : 'Create'} onDone={onCreate} onClose={onClose}>
      <Segmented
        options={[
          { value: 'member', label: 'Member' },
          { value: 'outsider', label: 'Non-member' },
        ]}
        value={kind}
        onChange={setKind}
      />

      {kind === 'outsider' ? (
        <Section footer="Non-members can only borrow if a member with deposits vouches for them as co-maker.">
          <Field
            label="Name"
            placeholder="Borrower’s full name"
            value={outsiderName}
            onChangeText={setOutsiderName}
            autoCapitalize="words"
            maxLength={40}
            error={err(errors.outsiderName)}
          />
          <Field
            label="Mobile"
            placeholder="Optional"
            keyboardType="phone-pad"
            value={outsiderPhone}
            onChangeText={setOutsiderPhone}
            maxLength={16}
          />
        </Section>
      ) : null}

      <Section
        title="Loan"
        footer={amountFooter}
        footerColor={principal && principal > cash ? theme.red : undefined}>
        <Field
          label="Amount"
          prefix="₱"
          placeholder="0"
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          error={err(errors.amount)}
        />
        <Field
          label="Term"
          keyboardType="number-pad"
          suffix="months"
          value={months}
          onChangeText={setMonths}
          maxLength={2}
          error={err(errors.months)}
        />
        <Field
          label="Interest per month"
          keyboardType="decimal-pad"
          suffix="%"
          value={rate}
          onChangeText={setRate}
          error={err(errors.rate)}
        />
        <View style={styles.inset}>
          <Segmented
            options={[
              { value: 'monthly', label: 'Pay monthly' },
              { value: 'semimonthly', label: 'Pay twice a month' },
            ]}
            value={payEvery}
            onChange={setPayEvery}
          />
        </View>
        <DateField label="Released" value={releaseDate} onChange={setReleaseDate} error={err(errors.releaseDate)} />
        <Field label="Note" placeholder="Optional" value={note} onChangeText={setNote} maxLength={60} />
      </Section>

      {preview ? (
        <Section
          title="Summary"
          footer={`Late fine: ${formatPeso(settings.lateFine)} per late payment${
            settings.graceDays > 0 ? ` after ${settings.graceDays} grace days` : ''
          }.`}>
          <Row title="Amount lent" value={formatPeso(principal!)} />
          <Row title={`Interest (${formatRate(rateValue!)} × ${monthsValue} mo)`} value={formatPeso(preview.interest)} />
          <Row title="Total to repay" value={formatPeso(preview.total)} valueColor={theme.text} />
          <Row title={`${preview.n} payments of`} value={formatPeso(preview.each)} />
          <Row title="First payment due" value={formatShort(preview.firstDue)} />
        </Section>
      ) : null}

      <PickList
        title={kind === 'member' ? 'Borrower' : 'Co-maker'}
        items={eligible}
        selectedId={kind === 'member' ? memberId : comakerId}
        onSelect={kind === 'member' ? setMemberId : setComakerId}
        render={(m) => ({ title: m.name })}
        empty="Only members who have made a deposit can borrow or be a co-maker."
        error={err(kind === 'member' ? errors.member : errors.comaker)}
        footer={
          relatedActive > 0
            ? `Heads up: this member already has ${relatedActive} unpaid ${relatedActive === 1 ? 'loan' : 'loans'}.`
            : undefined
        }
      />
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  inset: { paddingHorizontal: Spacing.three, paddingVertical: 10 },
});
