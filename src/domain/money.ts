import { getLanguage, t, type StringKey } from '@/i18n';

import { getCurrency } from './currencies';

/**
 * Money helpers. Every amount is an integer number of hundredths of the main currency (bani,
 * cents…), named `Bani`. Never store or sum floating point amounts.
 */

export type Bani = number;

export const MINUS = '−';

export type SignMode = 'none' | 'auto' | 'always';

export type FormatOptions = {
  /** 'auto' omits the decimals on whole amounts; 'always' shows two decimals. */
  decimals?: 'auto' | 'always';
  /** 'none' drops the sign, 'auto' shows only minus, 'always' shows + or minus. */
  sign?: SignMode;
  /** Add the currency symbol ("lei", "€", "$"…). */
  currency?: boolean;
};

export function assertBani(value: number): asserts value is Bani {
  if (!Number.isSafeInteger(value)) {
    throw new Error(`Amount must be an integer number of bani, got ${value}`);
  }
}

/** Number separators of the UI language: Romanian 1.234,56; English 1,234.56. */
export function separators(): { group: string; decimal: string } {
  return getLanguage() === 'ro' ? { group: '.', decimal: ',' } : { group: ',', decimal: '.' };
}

function groupThousands(digits: string, group: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, group);
}

/**
 * Formats an amount in the UI language and the main currency: 124550 → "1.245,50 lei" (Romanian,
 * RON), "€1,245.50" (English, EUR), 3520000 → "35.200 lei".
 */
export function formatMoney(amount: Bani, options: FormatOptions = {}): string {
  assertBani(amount);
  const { decimals = 'auto', sign = 'auto', currency = true } = options;
  const { group, decimal } = separators();
  const abs = Math.abs(amount);
  const whole = Math.floor(abs / 100);
  const cents = abs % 100;
  let body = groupThousands(String(whole), group);
  if (decimals === 'always' || cents !== 0) body += decimal + String(cents).padStart(2, '0');

  let prefix = '';
  if (sign !== 'none' && amount < 0) prefix = MINUS;
  else if (sign === 'always' && amount > 0) prefix = '+';

  if (!currency) return prefix + body;
  const cur = getCurrency();
  return getLanguage() === 'en' && cur.symbolFirstInEnglish
    ? prefix + cur.symbol + body
    : `${prefix}${body} ${cur.symbol}`;
}

/**
 * An amount as editable text: no grouping, the UI language's decimal separator, decimals only
 * when needed ("1245,5" → "1245,50"; whole amounts "35200"). `decimal` overrides the separator.
 */
export function formatPlain(
  amount: Bani,
  options: { decimal?: string; decimals?: 'auto' | 'always' } = {},
): string {
  assertBani(amount);
  const decimal = options.decimal ?? separators().decimal;
  const abs = Math.abs(amount);
  const whole = String(Math.floor(abs / 100));
  const cents = abs % 100;
  const text =
    options.decimals === 'always' || cents !== 0
      ? `${whole}${decimal}${String(cents).padStart(2, '0')}`
      : whole;
  return amount < 0 ? '-' + text : text;
}

/**
 * Parses a typed amount into bani, whatever the separators: "1.245,50", "1,245.50", "45,5",
 * "45.50", "−12", "35200", "35.200 lei". A single separator followed by 1–2 digits at the end is the
 * decimal one; otherwise separators group thousands. Returns null for anything else.
 */
export function parseMoney(text: string): Bani | null {
  const symbol = getCurrency().symbol;
  const cleaned = text.trim().replace(MINUS, '-').replace(/\s/g, '');
  const signChar = /^[+-]/.test(cleaned) ? cleaned.charAt(0) : '';
  let number = cleaned.slice(signChar.length);
  // The currency symbol may be typed before or after the number.
  for (const unit of [symbol, 'lei']) {
    const u = unit.toLowerCase();
    if (number.toLowerCase().endsWith(u)) number = number.slice(0, -u.length);
    if (number.toLowerCase().startsWith(u)) number = number.slice(u.length);
  }
  if (!/^[\d.,]+$/.test(number)) return null;
  const lastSep = Math.max(number.lastIndexOf('.'), number.lastIndexOf(','));
  let intPart = number;
  let fracPart = '';
  if (lastSep >= 0) {
    const sep = number[lastSep]!;
    const after = number.slice(lastSep + 1);
    const both = number.includes('.') && number.includes(',');
    const single = number.split(sep).length === 2;
    if (both || (single && after.length >= 1 && after.length <= 2)) {
      intPart = number.slice(0, lastSep);
      fracPart = after;
      if (fracPart.length === 0 || fracPart.length > 2 || /[.,]/.test(fracPart)) return null;
    }
  }
  // What is left before the decimals: digits, optionally grouped by threes with one separator.
  const grouped = /^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(intPart);
  if (!/^\d+$/.test(intPart) && !grouped) return null;
  if (grouped && fracPart && intPart.includes(number[lastSep]!)) return null;
  const whole = Number(intPart.replace(/[.,]/g, ''));
  const cents = Number(fracPart.padEnd(2, '0'));
  const value = whole * 100 + cents;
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
  // Romanian adds a linking word before the unit for 20+ (except 101–119, 201–219, …);
  // English has none (empty string).
  const link = n >= 20 && (rem === 0 || rem >= 20) ? t('money.of') : '';
  return `${n} ${link ? link + ' ' : ''}${many}`;
}

/**
 * Screen-reader text in the UI language: −4550 RON → "minus 45 lei and 50 bani"; other currencies
 * read the number and the currency name ("minus 45.50 euro").
 */
export function spokenMoney(amount: Bani): string {
  assertBani(amount);
  const abs = Math.abs(amount);
  const cur = getCurrency();
  let text: string;
  if (cur.code === 'RON') {
    const whole = Math.floor(abs / 100);
    const cents = abs % 100;
    const parts: string[] = [];
    if (whole > 0 || cents === 0) parts.push(countPhrase(whole, t('money.leuOne'), t('money.leiMany')));
    if (cents > 0) parts.push(countPhrase(cents, t('money.banOne'), t('money.baniMany')));
    text = parts.join(` ${t('money.and')} `);
  } else {
    text = `${formatMoney(abs, { currency: false })} ${t(`currency.name.${cur.code}` as StringKey)}`;
  }
  return amount < 0 ? `minus ${text}` : text;
}
