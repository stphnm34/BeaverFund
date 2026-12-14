import type { ReadLines } from '@/lib/reference';

/** Reading text from pictures works in the browser (see read-text.web.ts), not in the phone app yet. */
export const CAN_READ_TEXT = false;

export async function readText(_pictures: string[]): Promise<ReadLines[]> {
  throw new Error('reading text is not available here');
}
