/**
 * BeaverFund's colours and spacing. A calm, modern money-app look: warm
 * neutral backgrounds, white (or deep charcoal) cards, and a forest-green
 * brand colour taken from the app's splash screen. A wood-brown accent is
 * kept for the personal fund. Every colour is #RRGGBB so withAlpha() works.
 */

import '@/global.css';

export const Colors = {
  light: {
    /** Screen background. */
    background: '#F3F4EF',
    /** Cards and rows on top of the background. */
    cell: '#FFFFFF',
    cellPressed: '#ECEEE8',
    text: '#14181A',
    textSecondary: '#5E666B',
    textTertiary: '#A2A9AD',
    separator: '#E4E6E0',
    /** Segmented-control track, inputs and other neutral fills. */
    fill: '#EAECE6',
    fillSelected: '#FFFFFF',
    tabBar: '#FFFFFF',
    /** Brand: buttons, links, the selected tab. */
    tint: '#1F7A55',
    onTint: '#FFFFFF',
    green: '#16A34A',
    greenText: '#15803D',
    red: '#DC2626',
    orange: '#F59E0B',
    orangeText: '#B45309',
    purple: '#7C3AED',
    indigo: '#4F46E5',
    gray: '#8A9196',
    /** Warm beaver-brown accent for the personal fund. */
    wood: '#8B5E34',
    /** Soft drop shadow under cards (light mode only). */
    shadow: '#0B1F14',
  },
  dark: {
    background: '#120E0B',
    cell: '#1E1814',
    cellPressed: '#29211B',
    text: '#F7F2EC',
    textSecondary: '#B0A59A',
    textTertiary: '#786C61',
    separator: '#30271F',
    fill: '#2A221C',
    fillSelected: '#4A3C31',
    tabBar: '#1E1814',
    tint: '#3CCB8C',
    onTint: '#05261A',
    green: '#4ADE80',
    greenText: '#4ADE80',
    red: '#F87171',
    orange: '#FBBF24',
    orangeText: '#FBBF24',
    purple: '#A78BFA',
    indigo: '#818CF8',
    gray: '#8A9196',
    wood: '#C8935E',
    shadow: '#000000',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  small: 10,
  medium: 18,
  large: 24,
} as const;

/** Content is centred and capped at this width on tablets and the web. */
export const MaxContentWidth = 600;

/** Adds transparency to a #RRGGBB colour, e.g. for tinted badge backgrounds. */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}
