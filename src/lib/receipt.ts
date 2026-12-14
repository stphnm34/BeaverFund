import { ImageManipulator } from 'expo-image-manipulator';

import { toDataUri } from '@/lib/pictures';
import { CAN_READ_TEXT, readText } from '@/lib/read-text';
import { findReference, plainReference } from '@/lib/reference';

/** Below this the reader is guessing, usually because the picture is blurred. */
const SURE = 70;
/** The picture the admin sees, small enough to save with the request. */
const SAVED_WIDTH = 640;

export interface Receipt {
  /** The picture to send to the admin. */
  picture: string;
  /** The number, 'unclear' when it can't be read, or 'type' where reading isn't available. */
  reference: { value: string } | 'unclear' | 'type';
}

/**
 * Reads the reference number from a picture of a receipt. It's read twice at
 * different sizes and only counts when both times give the same number.
 */
export async function scanReceipt(uri: string): Promise<Receipt> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const at = (width: number) => ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  const picture = await toDataUri(
    original.width > SAVED_WIDTH ? await at(SAVED_WIDTH) : original,
    0.6,
  );
  if (!CAN_READ_TEXT) return { picture, reference: 'type' };

  const sizes = await Promise.all([1080, 1500].map(async (w) => toDataUri(await at(w), 0.95)));
  const [a, b] = (await readText(sizes)).map(findReference);
  const clear =
    a && b && plainReference(a.value) === plainReference(b.value) && Math.max(a.confidence, b.confidence) >= SURE;
  return { picture, reference: clear ? { value: a.value } : 'unclear' };
}
