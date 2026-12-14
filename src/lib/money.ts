/**
 * Money is stored as integer centavos to avoid floating-point errors
 * (₱12.50 is stored as 1250).
 */

export type Centavos = number;

/** Formats centavos as pesos, e.g. 125050 → "₱1,250.50", 50000 → "₱500". */
export function formatPeso(centavos: Centavos, opts: { sign?: boolean } = {}): string {
  const negative = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const whole = Math.floor(abs / 100);
  const cents = abs % 100;
  const wholeStr = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = cents === 0 ? wholeStr : `${wholeStr}.${String(cents).padStart(2, '0')}`;
  const prefix = negative ? '-' : opts.sign ? '+' : '';
  return `${prefix}₱${body}`;
}

/**
 * Parses user input like "1,250.50", "₱500" or "PHP 1,000" into centavos.
 * Returns null when the text is not a valid amount.
 */
export function parsePeso(input: string): Centavos | null {
  const cleaned = input.replace(/php|₱|p|,|\s/gi, '');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** Centavos → plain editable text, e.g. 125050 → "1250.50". */
export function toInputText(centavos: Centavos): string {
  if (!centavos) return '';
  const whole = Math.floor(centavos / 100);
  const cents = centavos % 100;
  return cents === 0 ? String(whole) : `${whole}.${String(cents).padStart(2, '0')}`;
}
