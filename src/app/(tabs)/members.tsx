import { router } from 'expo-router';
import { useMemo } from 'react';

import { Badge, LargeTitle, Row, Screen, Section } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { todayKey } from '@/lib/dates';
import { memberStatus } from '@/lib/fund';
import { Icons } from '@/lib/icons';
import { formatPeso } from '@/lib/money';
import { useAppStore, useSettings } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

export default function Members() {
  const theme = useTheme();
  const settings = useSettings();
  const { members, deposits } = useAppStore();
  const { accounts } = useAuth();
  // Which members have a client login (see Settings › Manage Accounts).
  const loginOf = (memberId: string) => accounts.find((a) => a.role === 'client' && a.memberId === memberId);
  const today = todayKey();

  const rows = useMemo(
    () =>
      members
        .map((m) => ({ member: m, status: memberStatus(m, deposits, settings, today) }))
        .sort((a, b) => a.member.name.localeCompare(b.member.name)),
    [members, deposits, settings, today],
  );
  const total = rows.reduce((s, r) => s + r.status.deposited, 0);

  return (
    <Screen>
      <LargeTitle
        title="Members"
        action={{ icon: Icons.add, label: 'Add member', onPress: () => router.push('/member/edit') }}
      />

      <Section
        title={`${members.length} ${members.length === 1 ? 'member' : 'members'}`}
        footer={rows.length > 0 ? `Total deposits: ${formatPeso(total)}` : 'Add everyone who joined the fund.'}>
        {rows.length === 0 ? (
          <Row
            icon={{ icon: Icons.addPerson, color: theme.tint }}
            title="Add Member"
            onPress={() => router.push('/member/edit')}
          />
        ) : (
          rows.map(({ member, status }) => (
            <Row
              key={member.id}
              title={member.name}
              subtitle={
                status.behind > 0
                  ? `Behind by ${formatPeso(status.behind)}`
                  : `${formatPeso(member.depositAmount)} per deposit · up to date`
              }
              badge={
                <>
                  {loginOf(member.id) ? <Badge label={`@${loginOf(member.id)!.username}`} tone="blue" /> : null}
                  {status.behind > 0 ? <Badge label="Behind" tone="orange" /> : null}
                </>
              }
              value={formatPeso(status.deposited)}
              valueColor={theme.text}
              onPress={() => router.push({ pathname: '/member/[id]', params: { id: member.id } })}
            />
          ))
        )}
      </Section>
    </Screen>
  );
}
