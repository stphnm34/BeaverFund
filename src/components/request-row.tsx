import { router } from 'expo-router';

import { Badge, Row } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { confirmAction } from '@/lib/confirm';
import { formatRelative, todayKey } from '@/lib/dates';
import { formatPeso } from '@/lib/money';
import { REQUEST_BADGE, REQUEST_LABEL } from '@/lib/requests';
import type { FundRequest } from '@/lib/types';
import { useAmounts } from '@/store/amounts-store';
import { memberName, useAppStore } from '@/store/app-store';

const sentOn = (r: FundRequest) => formatRelative(r.createdAt.slice(0, 10), todayKey());
const term = (r: FundRequest) => (r.kind === 'loan' ? `${r.months ?? 1} mo` : '');
const ref = (r: FundRequest) => (r.cash ? 'Cash' : r.reference ? `Ref ${r.reference}` : '');
const join = (...parts: string[]) => parts.filter(Boolean).join(' · ');

/** Admin: who asked for what. Opens the request to approve or reject it. */
export function RequestRow({ request: r }: { request: FundRequest }) {
  const theme = useTheme();
  const { members } = useAppStore();
  return (
    <Row
      title={memberName(members, r.memberId)}
      subtitle={join(REQUEST_LABEL[r.kind], term(r), sentOn(r), ref(r), r.note)}
      value={formatPeso(r.amount)}
      valueColor={theme.text}
      badge={r.status === 'pending' ? undefined : <Badge {...REQUEST_BADGE[r.status]} />}
      onPress={() => router.push({ pathname: '/requests/[id]', params: { id: r.id } })}
    />
  );
}

/** Client: one of their own requests. Tapping one that's still waiting cancels it. */
export function MyRequestRow({ request: r }: { request: FundRequest }) {
  const { peso } = useAmounts();
  const { remove } = useAppStore();
  const onCancel = async () => {
    if (
      await confirmAction(
        'Cancel this request?',
        `${REQUEST_LABEL[r.kind]} of ${formatPeso(r.amount)} won’t be sent to the admin.`,
        'Cancel Request',
      )
    ) {
      remove('requests', r.id);
    }
  };
  return (
    <Row
      title={`${REQUEST_LABEL[r.kind]} · ${peso(r.amount)}`}
      subtitle={join(`Sent ${sentOn(r)}`, term(r), ref(r), r.note)}
      badge={<Badge {...REQUEST_BADGE[r.status]} />}
      onPress={r.status === 'pending' ? onCancel : undefined}
      chevron={false}
    />
  );
}
