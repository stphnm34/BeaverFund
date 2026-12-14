import { router } from 'expo-router';

import { Badge, NavBar, Row, Screen, Section } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { Icons } from '@/lib/icons';
import { memberName, useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';

/** Admin: every login account. */
export default function Accounts() {
  const theme = useTheme();
  const { accounts, user } = useAuth();
  const { members } = useAppStore();
  const admins = accounts.filter((a) => a.role === 'admin');
  const clients = accounts.filter((a) => a.role === 'client');

  return (
    <Screen header={<NavBar title="Accounts" backLabel="Settings" />}>
      <Section title="Admin">
        {admins.map((a) => (
          <Row
            key={a.id}
            title={a.name}
            subtitle={`@${a.username}`}
            icon={{ icon: Icons.person, color: theme.orange }}
            badge={a.id === user?.id ? <Badge label="You" tone="blue" /> : undefined}
          />
        ))}
      </Section>

      <Section
        title="Clients"
        footer="Clients see the fund, their own loans and My Fund. They send requests; only the admin records them.">
        {clients.length === 0 ? (
          <Row title="No client accounts yet" titleColor={theme.textSecondary} />
        ) : (
          clients.map((a) => (
            <Row
              key={a.id}
              title={a.name}
              subtitle={`@${a.username} · ${a.memberId ? `member: ${memberName(members, a.memberId)}` : 'not linked to a member'}`}
              icon={{ icon: Icons.person, color: theme.tint }}
              onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: a.id } })}
            />
          ))
        )}
      </Section>

      <Section>
        <Row
          title="Create Client Account"
          titleColor={theme.tint}
          icon={{ icon: Icons.addPerson, color: theme.green }}
          onPress={() => router.push('/accounts/new')}
        />
      </Section>
    </Screen>
  );
}
