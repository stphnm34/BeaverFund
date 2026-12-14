import type { IconName } from '@/components/ui';
import type { Centavos } from '@/lib/money';

/** The looks a wallet card can have. The pictures are drawn by scripts/wallet-art. */
export const CARD = {
  green: { source: require('@/assets/images/wallet/card-green.webp'), ink: '#FFFFFF', shade: 'rgba(0,0,0,0.45)' },
  steel: { source: require('@/assets/images/wallet/card-steel.webp'), ink: '#F4F5F5', shade: 'rgba(0,0,0,0.6)' },
  gold: { source: require('@/assets/images/wallet/card-gold.webp'), ink: '#2E1F08', shade: 'rgba(255,244,214,0.55)' },
  blue: { source: require('@/assets/images/wallet/card-blue.webp'), ink: '#FFFFFF', shade: 'rgba(0,0,0,0.5)' },
  teal: { source: require('@/assets/images/wallet/card-teal.webp'), ink: '#FFFFFF', shade: 'rgba(0,0,0,0.55)' },
  wine: { source: require('@/assets/images/wallet/card-wine.webp'), ink: '#FFFFFF', shade: 'rgba(0,0,0,0.55)' },
  copper: { source: require('@/assets/images/wallet/card-copper.webp'), ink: '#FFFFFF', shade: 'rgba(0,0,0,0.55)' },
};

export type Finish = keyof typeof CARD;

/** Text on a card's button, which is filled with the card's ink colour. */
export const INK_ON = { green: '#0B4A35', steel: '#1B1E20', gold: '#FFF4D6', blue: '#12305C', teal: '#0A4A4E', wine: '#5A1422', copper: '#6B3013' };

/** A band of light that slides over cards and the picture window. */
export const SHEEN = require('@/assets/images/wallet/sheen.webp');

export interface WalletCard {
  /** For cards whose name can change; the others go by their label. */
  id?: string;
  label: string;
  /** Money, or ready-made text such as a percentage. */
  amount: Centavos | string;
  icon: IconName;
  finish: Finish;
  /** Shown on the card once it's taken out (up to three). */
  rows: { label: string; value: string }[];
  action?: { label: string; onPress: () => void };
}
