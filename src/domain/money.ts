import { getLanguage, t } from '@/i18n';

/**
 * Money helpers. Every amount is an integer number of bani (1 leu = 100 bani).
 * Never store or sum floating point amounts.
 */

export type Bani = number;

export const MINUS = '−';
export const CURRENCY_SUFFIX = 'lei';

export type SignMode = 'none' | 'auto' | 'always';

export type FormatOptions = {
  /** 'auto' omits ",00" on whole amounts; 'always' shows two decimals. */
  decimals?: 'auto' | 'always';
  /** 'none' drops the sign, 'auto' shows only minus, 'always' shows + or minus. */
  sign?: SignMode;
  /** Append " lei". */
  currency?: boolean;
};

export function assertBani(value: number): asserts value is Bani {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`Amount must be an integer number of bani, got ${value}`);
  }
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Formats bani in ro-RO style: 124550 → "1.245,50", 3520000 → "35.200". */
export function formatMoney(amount: Bani, options: FormatOptions = {}): string {
  assertBani(amount);
  const { decimals = 'auto', sign = 'auto', currency = true } = options;
  const abs = Math.abs(amount);
  const lei = Math.floor(abs / 100);
  const bani = abs % 100;
  let body = groupThousands(String(lei));
  if (decimals === 'always' || bani !== 0) body += ',' + String(bani).padStart(2, '0');

  let prefix = '';
  if (sign !== 'none' && amount < 0) prefix = MINUS;
  else if (sign === 'always' && amount > 0) prefix = '+';

  return prefix + body + (currency ? ' ' + CURRENCY_SUFFIX : '');
}

/**
 * Parses a ro-RO amount string into bani. Accepts "1.245,50", "45,5", "−12", "-12", "35200".
 * Returns null when the text is not a valid amount or has more than 2 decimals.
 */
export function parseMoney(text: string): Bani | null {
  const cleaned = text
    .trim()
    .replace(/\s|lei$/gi, '')
    .replace(MINUS, '-');
  const match = /^([+-]?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const [, signChar, intPart = '', fracPart = ''] = match;
  const lei = Number(intPart.replace(/\./g, ''));
  const bani = Number(fracPart.padEnd(2, '0'));
  const value = lei * 100 + bani;
  if (!Number.isSafeInteger(value)) return null;
  return signChar === '-' ? -value : value;
}

export function sumBani(amounts: readonly Bani[]): Bani {
  let total = 0;
  for (const a of amounts) {
    assertBani(a);
    total += a;
  }
  return total;
}

/** Amount with its unit word: 1 leu, 2 lei; in Romanian also 20 de lei, 101 lei, 120 de lei. */
function countPhrase(n: number, one: string, many: string): string {
  if (n === 1) return `1 ${one}`;
  const rem = n % 100;
  // Romanian puts 'de' before the unit for 20+ (except 101–119, 201–219, …).
  const needsDe = getLanguage() === 'ro' && n >= 20 && (rem === 0 || rem >= 20);
  return `${n} ${needsDe ? 'de ' : ''}${many}`;
}

/** Screen-reader text in the UI language: −4550 → "minus 45 lei and 50 bani". */
export function spokenMoney(amount: Bani): string {
  assertBani(amount);
  const abs = Math.abs(amount);
  const lei = Math.floor(abs / 100);
  const bani = abs % 100;
  const parts: string[] = [];
  if (lei > 0 || bani === 0) parts.push(countPhrase(lei, t('money.leuOne'), t('money.leiMany')));
  if (bani > 0) parts.push(countPhrase(bani, t('money.banOne'), t('money.baniMany')));
  const text = parts.join(` ${t('money.and')} `);
  return amount < 0 ? `minus ${text}` : text;
}
