import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui';
import { Radius, Spacing, withAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Icons } from '@/lib/icons';
import { useAppStore } from '@/store/app-store';

/** A warning bar when the server couldn't be reached or a change wasn't saved. */
export function SyncNotice() {
  const theme = useTheme();
  const { syncError } = useAppStore();
  if (!syncError) return null;
  return (
    <View style={[styles.bar, { backgroundColor: withAlpha(theme.orange, 0.15) }]}>
      <Icon name={Icons.warning} size={18} color={theme.orangeText} />
      <ThemedText type="footnote" style={[styles.text, { color: theme.orangeText }]}>
        {syncError}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
  },
  text: { flex: 1, fontWeight: 500 },
});
