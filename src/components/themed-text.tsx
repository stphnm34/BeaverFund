import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Apple's iOS text styles (sizes, weights and tracking from the Human Interface Guidelines). */
export type TextStyleName =
  | 'largeTitle'
  | 'title1'
  | 'title2'
  | 'title3'
  | 'headline'
  | 'body'
  | 'callout'
  | 'subheadline'
  | 'footnote'
  | 'caption';

export type ThemedTextProps = TextProps & {
  type?: TextStyleName;
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'body', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  return (
    <Text style={[styles.base, { color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />
  );
}

/** The system font: San Francisco on Apple devices, Segoe UI / Roboto elsewhere. */
const fontFamily = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  default: undefined,
});

const styles = StyleSheet.create({
  base: { fontFamily },
  largeTitle: { fontSize: 34, lineHeight: 45, fontWeight: 700, letterSpacing: 0.37 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: 700, letterSpacing: 0.36 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: 700, letterSpacing: 0.35 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: 600, letterSpacing: 0.38 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: 600, letterSpacing: -0.41 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: 400, letterSpacing: -0.41 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: 400, letterSpacing: -0.32 },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: 400, letterSpacing: -0.24 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: 400, letterSpacing: -0.08 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: 400 },
});
