import { Tabs } from 'expo-router/tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '@/components/glass';
import { Icon } from '@/components/ui';
import { Colors, withAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAppStore } from '@/store/app-store';
import { useAuth } from '@/store/auth-store';
import { Icons } from '@/lib/icons';

const BAR_HEIGHT = 64;
const RADIUS = BAR_HEIGHT / 2;

export default function TabsLayout() {
  const theme = useTheme();
  const { isAdmin } = useAuth();
  const { requests } = useAppStore();
  const loanRequests = requests.filter((r) => r.kind === 'loan' && r.status === 'pending').length;
  const insets = useSafeAreaInsets();
  const dark = theme.background === Colors.dark.background;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: theme.tint,
        tabBarInactiveTintColor: theme.textSecondary,
        // The open tab sits in a tinted drop of glass.
        tabBarActiveBackgroundColor: withAlpha(theme.tint, dark ? 0.16 : 0.13),
        tabBarLabelStyle: { fontSize: 10, fontWeight: 600 },
        tabBarIconStyle: { height: 26 },
        tabBarItemStyle: { padding: 0, marginVertical: 6, borderRadius: RADIUS - 6, overflow: 'hidden' },
        // A floating glass pill; screens scroll underneath it (see Screen in components/ui).
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: Math.max(insets.bottom, 14),
          maxWidth: 440,
          marginHorizontal: 'auto',
          height: BAR_HEIGHT,
          paddingTop: 0,
          paddingBottom: 0,
          paddingHorizontal: 6,
          borderRadius: RADIUS,
          borderTopWidth: 0,
          backgroundColor: 'transparent',
          boxShadow: `0px 10px 30px ${withAlpha('#000000', dark ? 0.5 : 0.18)}`,
        },
        tabBarBackground: () => <Glass radius={RADIUS} dark={dark} />,
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Fund', tabBarIcon: ({ color }) => <Icon name={Icons.fund} size={24} color={color} /> }}
      />
      <Tabs.Screen
        name="personal"
        options={{ title: 'My Fund', tabBarIcon: ({ color }) => <Icon name={Icons.wallet} size={24} color={color} /> }}
      />
      {/* Only the admin sees members and loans. Clients find their own loans on My Fund. */}
      <Tabs.Protected guard={isAdmin}>
        <Tabs.Screen
          name="members"
          options={{ title: 'Members', tabBarIcon: ({ color }) => <Icon name={Icons.members} size={24} color={color} /> }}
        />
        <Tabs.Screen
          name="loans"
          options={{
            title: 'Loans',
            tabBarIcon: ({ color }) => <Icon name={Icons.loans} size={24} color={color} />,
            tabBarBadge: loanRequests > 0 ? loanRequests : undefined,
            tabBarBadgeStyle: { backgroundColor: theme.red, color: '#FFFFFF' },
          }}
        />
      </Tabs.Protected>
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: ({ color }) => <Icon name={Icons.settings} size={24} color={color} /> }}
      />
    </Tabs>
  );
}
