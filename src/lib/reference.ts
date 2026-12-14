/**
 * Finds the reference number in the text of a payment receipt (GCash, Maya,
 * banks). Pure helpers, no storage.
 */

/** A word read from a picture, and how sure the reader is of it (0–100). */
export interface ReadWord {
  text: string;
  confidence: number;
}
/** The words of a receipt, line by line from the top. */
export type ReadLines = ReadWord[][];

const LABEL =
  /\b(?:(?:transaction|trans|txn|payment|instapay|pesonet)\s*)?(?:ref(?:erence)?(?=[\s.:#]|no|num|id|code|$)\.?\s*(?:number|num(?![a-z])|no(?![a-z])|id(?![a-z])|code|#)?|(?:trace|transaction|trans|txn|confirmation)\s*(?:number|no(?![a-z])|id(?![a-z])|#))\s*[.:#]*/i;
const MONTH = /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;

/** The reference part of a run of words: "5012 345 678901 Dec 14, 2026" → "5012 345 678901". */
function takeNumber(words: ReadWord[]): { value: string; confidence: number } | null {
  const parts: ReadWord[] = [];
  for (const w of words) {
    const text = w.text.replace(/^[:#.]+|[.,:]+$/g, '');
    if (!text) continue;
    // Capitals, digits and dashes only, and a digit unless it's in the middle of grouped characters.
    if (!/^[A-Z0-9-]+$/.test(text) || MONTH.test(text) || !(/\d/.test(text) || (parts.length > 0 && /^[A-F]{4}$/.test(text)))) {
      // "14 Dec 2026" right after the number: the 14 belongs to the date.
      if (MONTH.test(text) && parts.length > 1 && /^\d{1,2}$/.test(parts[parts.length - 1].text)) parts.pop();
      break;
    }
    parts.push({ text, confidence: w.confidence });
  }
  const value = parts.map((p) => p.text).join(' ');
  const letters = value.replace(/[^A-Z0-9]/g, '');
  const digits = letters.replace(/\D/g, '').length;
  if (letters.length < 8 || letters.length > 30 || digits < 5) return null;
  // A date or a phone number isn't a reference.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) || /^(?:09|639)\d{9}$/.test(letters)) return null;
  return { value, confidence: Math.min(...parts.map((p) => p.confidence)) };
}

/** The number next to or just under a label like "Ref No." or "Transaction ID". */
export function findReference(lines: ReadLines): { value: string; confidence: number } | null {
  for (let i = 0; i < lines.length; i++) {
    const label = LABEL.exec(lines[i].map((w) => w.text).join(' '));
    if (!label) continue;
    // The words after the label. A word like "No.5012" counts from where the label ends.
    const end = label.index + label[0].length;
    const after: ReadWord[] = [];
    let at = 0;
    for (const w of lines[i]) {
      const stop = at + w.text.length;
      if (stop > end) after.push({ ...w, text: w.text.slice(Math.max(0, end - at)) });
      at = stop + 1;
    }
    const found = takeNumber(after) ?? takeNumber(lines[i + 1] ?? []) ?? takeNumber(lines[i + 2] ?? []);
    if (found) return found;
  }
  return null;
}

/** For comparing: without spaces and dashes. */
export const plainReference = (reference: string) => reference.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Whether a typed number could be a reference. */
export const looksLikeReference = (reference: string) =>
  plainReference(reference).length >= 8 && /\d{3}/.test(reference);
