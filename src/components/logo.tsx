import { Image } from 'expo-image';

/** The BeaverFund beaver, with rounded corners like an app icon. Made by scripts/logo. */
export function Logo({ size }: { size: number }) {
  return (
    <Image
      source={require('@/assets/images/logo.webp')}
      style={{ width: size, height: size, borderRadius: size * 0.27 }}
      contentFit="cover"
      draggable={false}
      accessible={false}
      alt=""
    />
  );
}
