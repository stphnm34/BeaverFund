import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Button, Icon, Screen, SheetHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * What goes around a form: its own sheet with Cancel · Title · Save, or, when
 * `onClose` is given, a part of the page it's on with a ✕ and a button at the end.
 */
export function FormFrame({
  title,
  doneLabel = 'Save',
  doneDisabled,
  onDone,
  onClose,
  children,
}: {
  title: string;
  doneLabel?: string;
  doneDisabled?: boolean;
  onDone: () => void;
  onClose?: () => void;
  children: ReactNode;
}) {
  if (!onClose) {
    return (
      <Screen
        edges={['top', 'bottom']}
        header={<SheetHeader title={title} doneLabel={doneLabel} onDone={onDone} doneDisabled={doneDisabled} />}>
        {children}
      </Screen>
    );
  }
  return (
    <InlinePanel title={title} onClose={onClose}>
      {children}
      <Button label={doneLabel} onPress={onDone} disabled={doneDisabled} />
    </InlinePanel>
  );
}

/** Something that opened on a page: its title with a ✕, then the content. */
export function InlinePanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Animated.View entering={FadeInDown.duration(300)} style={styles.inline}>
      <View style={styles.head}>
        <ThemedText type="title3" style={styles.title}>
          {title}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          onPress={onClose}
          style={({ pressed }) => [styles.close, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
          <Icon name={{ ios: 'xmark', md: 'close' }} size={18} color={theme.textSecondary} />
        </Pressable>
      </View>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  inline: { gap: Spacing.three },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: Spacing.three },
  title: { flex: 1 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
