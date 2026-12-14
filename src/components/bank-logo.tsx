import { Image } from 'expo-image';
import { View } from 'react-native';

/** E-wallets and banks whose logo shows on a wallet card. The pictures' sources are in the README. */
const LOGOS = [
  { name: 'GCash', match: /^g-?\s?cash\b/i, source: require('@/assets/images/banks/gcash.webp'), shape: 504 / 120, paper: '#FFFFFF' },
  { name: 'Maya', match: /^(pay)?maya\b/i, source: require('@/assets/images/banks/maya.webp'), shape: 413 / 120, paper: '#0A0F0D' },
  { name: 'GoTyme', match: /^go\s?tyme\b/i, source: require('@/assets/images/banks/gotyme.webp'), shape: 380 / 120, paper: '#FFFFFF' },
];

/** The logo for a card with this name, if there is one. */
export const findLogo = (name: string) => LOGOS.find((l) => l.match.test(name.trim()));

/** A bank's logo on a small label. Draws nothing when there's no logo for the name. */
export function BankLogo({ name, height }: { name: string; height: number }) {
  const logo = findLogo(name);
  if (!logo) return null;
  const tall = height * 0.62;
  return (
    <View
      style={{
        height,
        justifyContent: 'center',
        paddingHorizontal: height * 0.32,
        borderRadius: height * 0.3,
        backgroundColor: logo.paper,
      }}>
      <Image source={logo.source} style={{ height: tall, width: tall * logo.shape }} contentFit="contain" draggable={false} />
    </View>
  );
}
