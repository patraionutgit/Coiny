/**
 * The app's main currency. Every amount is shown in it; there is no conversion. Amounts are still
 * stored as integers of the currency's hundredth (cents, bani…).
 */
export type Currency = {
  /** ISO 4217 code. */
  code: string;
  /** What is written next to amounts. */
  symbol: string;
  /** In English the symbol goes before the number ("$12.50"); letter symbols stay after. */
  symbolFirstInEnglish: boolean;
};

const c = (code: string, symbol: string, symbolFirstInEnglish = true): Currency => ({
  code,
  symbol,
  symbolFirstInEnglish,
});

/** The most used currencies, in the order the picker shows them. */
export const CURRENCIES: readonly Currency[] = [
  c('RON', 'lei', false),
  c('EUR', '€'),
  c('USD', '$'),
  c('GBP', '£'),
  c('CHF', 'CHF', false),
  c('MDL', 'MDL', false),
  c('HUF', 'Ft', false),
  c('PLN', 'zł', false),
  c('CZK', 'Kč', false),
  c('RSD', 'RSD', false),
  c('UAH', '₴'),
  c('TRY', '₺'),
  c('SEK', 'kr', false),
  c('NOK', 'kr', false),
  c('DKK', 'kr', false),
  c('ISK', 'kr', false),
  c('CAD', 'C$'),
  c('AUD', 'A$'),
  c('NZD', 'NZ$'),
  c('MXN', 'MX$'),
  c('BRL', 'R$'),
  c('ARS', 'ARS', false),
  c('CLP', 'CLP', false),
  c('COP', 'COP', false),
  c('JPY', '¥'),
  c('CNY', 'CN¥'),
  c('HKD', 'HK$'),
  c('SGD', 'S$'),
  c('KRW', '₩'),
  c('INR', '₹'),
  c('IDR', 'Rp'),
  c('THB', '฿'),
  c('PHP', '₱'),
  c('MYR', 'RM'),
  c('ILS', '₪'),
  c('AED', 'AED', false),
  c('SAR', 'SAR', false),
  c('EGP', 'EGP', false),
  c('ZAR', 'R'),
  c('NGN', '₦'),
];

const byCode = new Map(CURRENCIES.map((cur) => [cur.code, cur]));
const FALLBACK = byCode.get('RON')!;

export function currencyOf(code: string | null | undefined): Currency {
  return (code && byCode.get(code.toUpperCase())) || FALLBACK;
}

export function isSupportedCurrency(code: string | null | undefined): boolean {
  return !!code && byCode.has(code.toUpperCase());
}

let current: Currency = FALLBACK;

export function getCurrency(): Currency {
  return current;
}

/** Switches the currency used to format amounts (the root layout re-renders the app afterwards). */
export function setCurrency(code: string): void {
  current = currencyOf(code);
}

/**
 * The currency to use: the one saved in Settings; else, for installs from before currencies
 * existed, RON; else the phone's region currency when supported, or the euro.
 */
export function resolveCurrency(
  saved: string | null,
  onboardingDone: boolean,
  phoneCurrency: string | null | undefined,
): string {
  if (saved && isSupportedCurrency(saved)) return saved;
  if (onboardingDone) return 'RON';
  return isSupportedCurrency(phoneCurrency) ? phoneCurrency!.toUpperCase() : 'EUR';
}
