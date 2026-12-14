/**
 * Date helpers that work on local calendar days ("YYYY-MM-DD" keys).
 * We never use UTC parsing for day keys, so a transaction logged at 11pm in
 * Manila stays on the right day.
 */

export type DayKey = string; // "YYYY-MM-DD"

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isValidKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return toKey(fromKey(key)) === key;
}

export function todayKey(now: Date = new Date()): DayKey {
  return toKey(now);
}

export function addDays(key: DayKey, days: number): DayKey {
  const d = fromKey(key);
  return toKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

/** Whole days from a to b (b - a). */
export function diffDays(a: DayKey, b: DayKey): number {
  const ms = fromKey(b).getTime() - fromKey(a).getTime();
  return Math.round(ms / 86_400_000);
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** Builds a key for a given year/month, clamping the day to the month's length. */
export function clampedKey(year: number, monthIndex: number, day: number): DayKey {
  const d = new Date(year, monthIndex, 1); // normalises month overflow
  const y = d.getFullYear();
  const m = d.getMonth();
  return toKey(new Date(y, m, Math.min(day, daysInMonth(y, m))));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatShort(key: DayKey): string {
  const d = fromKey(key);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "Fri, Dec 4, 2026", or '' for an invalid key. */
export function formatLong(key: DayKey): string {
  if (!isValidKey(key)) return '';
  const d = fromKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${formatShort(key)}, ${d.getFullYear()}`;
}

export function formatRelative(key: DayKey, today: DayKey = todayKey()): string {
  const diff = diffDays(key, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  const d = fromKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${formatShort(key)}`;
}

/** For due dates in sentences: "today", "tomorrow" or "on Mon, Jan 4". */
export function formatDue(key: DayKey, today: DayKey = todayKey()): string {
  const diff = diffDays(key, today);
  if (diff === 0) return 'today';
  if (diff === -1) return 'tomorrow';
  return `on ${WEEKDAYS[fromKey(key).getDay()]}, ${formatShort(key)}`;
}
