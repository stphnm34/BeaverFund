/** A rectangle in the folding wallet's grid units. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Measurements of the folding wallet on Fund and My Fund. Open, it's laid out on a
 * 1200 × 880 grid: the picture side is the left half, the card side the right
 * half, and it folds along the middle. The leather in scripts/wallet-art is
 * drawn to the same sizes.
 */
export const FOLD = {
  W: 1200,
  H: 880,
  HALF: 600,
  /** The window the picture shows through. */
  WINDOW: { left: 110, top: 130, width: 380, height: 620 } satisfies Box,
  POCKET_TOP: 590,
  /** How high the cards go, and the most one shows above the next. */
  CARD_TOP: 60,
  MAX_STEP: 160,
  /** This many cards fit; with more, they scroll. */
  CARDS_SHOWN: 4,
  /** Distance of the eye when parts turn, in pixels. */
  PERSPECTIVE: 900,
} as const;

/** What's in front of what. The cards in the pocket count up from 1, so they can trade places. */
export const LAYER = { pocket: 1000, behindOut: 1001, out: 1002 } as const;
