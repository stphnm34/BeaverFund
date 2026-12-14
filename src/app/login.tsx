import { BlurView } from 'expo-blur';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputProps,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui';
import { Colors, Radius, Spacing, withAlpha } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DEFAULT_ADMIN } from '@/lib/auth';
import { Icons } from '@/lib/icons';
import { useAuth } from '@/store/auth-store';

const LOGO_SIZE = 112;

type IconName = (typeof Icons)[keyof typeof Icons];

/**
 * Sign in. A macOS-style look: soft colour blobs drift behind a blurred
 * wallpaper, with a frosted-glass card on top. A successful login flips the
 * route guard to setup or the dashboard.
 */
export default function Login() {
  const theme = useTheme();
  const dark = theme.background === Colors.dark.background;
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  // The card shakes when sign-in fails.
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const doShake = () => {
    shake.set(
      withSequence(
        withTiming(-10, { duration: 50 }),
        withRepeat(withTiming(10, { duration: 80 }), 4, true),
        withTiming(0, { duration: 50 }),
      ),
    );
  };

  const onSubmit = async () => {
    if (busy) return;
    if (!username.trim() || !password) {
      setError('Enter your username and password');
      doShake();
      return;
    }
    setBusy(true);
    const err = await login(username, password);
    // On success this screen goes away, so only update it on failure.
    if (err) {
      setError(err);
      setBusy(false);
      doShake();
    }
  };

  // Blob positions follow the window, so wide screens get colour everywhere.
  const { width: w, height: h } = useWindowDimensions();
  const glassBorder = withAlpha('#FFFFFF', dark ? 0.12 : 0.65);

  return (
    <View style={[styles.root, { backgroundColor: dark ? '#06100C' : '#E9F0EC' }]}>
      {/* Wallpaper: drifting colour blobs, blurred into a soft gradient. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Blob color={theme.tint} size={460} x={w * 0.1 - 230} y={h * 0.08 - 230} dx={60} dy={40} duration={9000} />
        <Blob color="#2BB3A3" size={380} x={w * 0.85 - 190} y={h * 0.3 - 190} dx={-70} dy={50} duration={11000} />
        <Blob
          color={dark ? '#B8743A' : '#E9A75F'}
          size={340}
          x={w * 0.15 - 170}
          y={h * 0.75 - 170}
          dx={80}
          dy={-50}
          duration={10000}
        />
        <Blob
          color={dark ? '#4C5BD4' : '#8FA2FF'}
          size={300}
          x={w * 0.75 - 150}
          y={h * 0.92 - 150}
          dx={-50}
          dy={-60}
          duration={12000}
        />
        <BlurView intensity={90} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      </View>

      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.column}>
              <View style={styles.brand}>
                <FloatingLogo />
                <Animated.View entering={FadeInDown.delay(150).duration(500)}>
                  <ThemedText style={styles.brandName}>BeaverFund</ThemedText>
                </Animated.View>
                <Animated.View entering={FadeInDown.delay(250).duration(500)}>
                  <ThemedText themeColor="textSecondary" style={styles.tagline}>
                    Your group’s sinking fund, one stick at a time.
                  </ThemedText>
                </Animated.View>
              </View>

              <Animated.View entering={FadeInUp.delay(300).springify().damping(16)}>
                <Animated.View
                  style={[
                    styles.card,
                    {
                      borderColor: glassBorder,
                      boxShadow: `0px 24px 60px ${withAlpha('#000000', dark ? 0.45 : 0.12)}`,
                    },
                    shakeStyle,
                  ]}>
                  {/* Frosted glass: blur what's behind, tint it slightly. */}
                  <BlurView
                    intensity={60}
                    tint={dark ? 'dark' : 'light'}
                    style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(theme.cell, dark ? 0.45 : 0.55) }]}
                  />
                  <View style={styles.cardBody}>
                    <View style={styles.cardHead}>
                      <ThemedText type="title2">Welcome back</ThemedText>
                      <ThemedText themeColor="textSecondary">Sign in with the username your admin gave you.</ThemedText>
                    </View>

                    <Animated.View entering={FadeInUp.delay(420).duration(400)}>
                      <InputField
                        label="Username"
                        icon={Icons.user}
                        placeholder="e.g. juan"
                        value={username}
                        onChangeText={(t) => {
                          setUsername(t);
                          setError(null);
                        }}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="username"
                        autoFocus
                        returnKeyType="next"
                        onSubmitEditing={() => passwordRef.current?.focus()}
                        invalid={!!error}
                        dark={dark}
                      />
                    </Animated.View>

                    <Animated.View entering={FadeInUp.delay(500).duration(400)}>
                      <InputField
                        inputRef={passwordRef}
                        label="Password"
                        icon={Icons.lock}
                        placeholder="Your password"
                        value={password}
                        onChangeText={(t) => {
                          setPassword(t);
                          setError(null);
                        }}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        autoComplete="current-password"
                        returnKeyType="go"
                        onSubmitEditing={onSubmit}
                        invalid={!!error}
                        dark={dark}
                        trailing={
                          <Pressable
                            onPress={() => setShowPassword((s) => !s)}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                            <Icon
                              name={showPassword ? Icons.eyeOff : Icons.eye}
                              size={20}
                              color={theme.textSecondary}
                            />
                          </Pressable>
                        }
                      />
                    </Animated.View>

                    {error ? (
                      <Animated.View
                        key={error}
                        entering={FadeIn.duration(200)}
                        style={[styles.error, { backgroundColor: withAlpha(theme.red, 0.12) }]}>
                        <ThemedText type="footnote" style={[styles.errorText, { color: theme.red }]}>
                          {error}
                        </ThemedText>
                      </Animated.View>
                    ) : null}

                    <Animated.View entering={FadeInUp.delay(580).duration(400)}>
                      <SignInButton busy={busy} onPress={onSubmit} />
                    </Animated.View>
                  </View>
                </Animated.View>
              </Animated.View>

              <Animated.View entering={FadeIn.delay(800).duration(600)}>
                <ThemedText type="footnote" themeColor="textSecondary" style={styles.footer}>
                  Forgot your password? Ask your admin to reset it.
                </ThemedText>
                {__DEV__ ? (
                  <ThemedText type="footnote" themeColor="textSecondary" style={[styles.footer, styles.dim]}>
                    First time? Sign in with {DEFAULT_ADMIN.username} / {DEFAULT_ADMIN.password}
                  </ThemedText>
                ) : null}
              </Animated.View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

/** A big soft circle of colour that slowly drifts back and forth. */
function Blob({
  color,
  size,
  x,
  y,
  dx,
  dy,
  duration,
}: {
  color: string;
  size: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  duration: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [t, duration]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: t.value * dx }, { translateY: t.value * dy }, { scale: 1 + t.value * 0.12 }],
  }));
  return (
    <Animated.View
      style={[
        styles.blob,
        { width: size, height: size, left: x, top: y, backgroundColor: withAlpha(color, 0.55) },
        style,
      ]}
    />
  );
}

/** The app mark, like a macOS app icon: pops in, then bobs gently. */
function FloatingLogo() {
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.set(withDelay(700, withRepeat(withTiming(-6, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [bob]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));
  return (
    <Animated.View entering={ZoomIn.springify().damping(12)}>
      <Animated.View
        style={[styles.logo, style]}>
        <Logo size={LOGO_SIZE} />
      </Animated.View>
    </Animated.View>
  );
}

/** A labelled glass input with a leading icon; it glows green when focused. */
function InputField({
  label,
  icon,
  trailing,
  invalid,
  inputRef,
  dark,
  ...input
}: TextInputProps & {
  label: string;
  icon: IconName;
  trailing?: ReactNode;
  invalid?: boolean;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  dark: boolean;
}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = invalid
    ? theme.red
    : focused
      ? theme.tint
      : withAlpha(dark ? '#FFFFFF' : '#000000', dark ? 0.1 : 0.06);
  return (
    <View style={styles.field}>
      <ThemedText type="footnote" themeColor="textSecondary" style={styles.fieldLabel}>
        {label}
      </ThemedText>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: withAlpha(dark ? '#000000' : '#FFFFFF', focused ? 0.55 : dark ? 0.3 : 0.6),
            borderColor,
            boxShadow: focused ? `0px 0px 0px 4px ${withAlpha(theme.tint, 0.18)}` : undefined,
          },
        ]}>
        <Icon name={icon} size={18} color={focused ? theme.tint : theme.textSecondary} />
        <TextInput
          ref={inputRef}
          placeholderTextColor={theme.textTertiary}
          style={[styles.input, { color: theme.text }]}
          accessibilityLabel={label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...input}
        />
        {trailing}
      </View>
    </View>
  );
}

/** The main button: springs down when pressed, shows a spinner while signing in. */
function SignInButton({ busy, onPress }: { busy: boolean; onPress: () => void }) {
  const theme = useTheme();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sign In"
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      onPressIn={() => scale.set(withSpring(0.96, { damping: 15 }))}
      onPressOut={() => scale.set(withSpring(1, { damping: 12 }))}>
      <Animated.View
        style={[
          styles.button,
          {
            backgroundColor: theme.tint,
            boxShadow: `0px 8px 20px ${withAlpha(theme.tint, 0.35)}`,
            opacity: busy ? 0.85 : 1,
          },
          style,
        ]}>
        {busy ? (
          <ActivityIndicator color={theme.onTint} />
        ) : (
          <>
            <ThemedText type="headline" style={{ color: theme.onTint }}>
              Sign In
            </ThemedText>
            <Icon name={Icons.arrowRight} size={18} color={theme.onTint} />
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  flex: { flex: 1 },
  blob: { position: 'absolute', borderRadius: 999 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.five },
  column: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: Spacing.four },
  brand: { alignItems: 'center', gap: Spacing.one },
  logo: {
    borderRadius: LOGO_SIZE * 0.27,
    boxShadow: `0px 12px 30px ${withAlpha('#1B5F6E', 0.45)}`,
    marginBottom: Spacing.two,
  },
  brandName: { fontSize: 34, lineHeight: 41, fontWeight: 800, letterSpacing: -0.5 },
  tagline: { fontSize: 15, lineHeight: 20, textAlign: 'center' },
  card: { borderRadius: 28, borderWidth: 1, overflow: 'hidden' },
  cardBody: { padding: Spacing.four, gap: Spacing.three },
  cardHead: { gap: Spacing.one, marginBottom: Spacing.one },
  field: { gap: 6 },
  fieldLabel: { fontWeight: 600, paddingLeft: 2 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  input: { flex: 1, fontSize: 17, paddingVertical: 12 },
  error: { borderRadius: Radius.small, paddingVertical: 10, paddingHorizontal: 12 },
  errorText: { fontWeight: 600 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 54,
    borderRadius: 16,
    marginTop: Spacing.one,
  },
  footer: { textAlign: 'center', marginTop: Spacing.one },
  dim: { opacity: 0.7 },
});
