import { CURRENCIES, resolveCurrency, setCurrency } from '@/domain/currencies';
import { formatMoney, formatPlain, parseMoney, spokenMoney } from '@/domain/money';
import { unlocksAdFree } from '@/domain/promo';
import { setLanguage, t } from '@/i18n';
import { en } from '@/i18n/en';

afterEach(() => {
  setLanguage('ro');
  setCurrency('RON');
});

describe('main currency', () => {
  it('formats in the chosen currency and the UI language', () => {
    setCurrency('EUR');
    expect(formatMoney(124550)).toBe('1.245,50 €');
    setLanguage('en');
    expect(formatMoney(124550)).toBe('€1,245.50');
    expect(formatMoney(-4550, { sign: 'always' })).toBe('−€45.50');
    setCurrency('RON');
    expect(formatMoney(124550)).toBe('1,245.50 lei');
    setCurrency('PLN');
    expect(formatMoney(1000)).toBe('10 zł');
  });

  it('labels and spoken amounts use the currency', () => {
    setCurrency('USD');
    expect(t('budgets.amount')).toBe('Suma lunară ($)');
    expect(spokenMoney(-4550)).toBe('minus 45,50 Dolar american');
  });

  it('editable amounts and typed amounts work with either separator', () => {
    setLanguage('en');
    expect(formatPlain(124550)).toBe('1245.50');
    expect(parseMoney('1245.50')).toBe(124550);
    setCurrency('USD');
    expect(parseMoney('$12')).toBe(1200);
    setCurrency('RON');
    setLanguage('ro');
    expect(formatPlain(124550)).toBe('1245,50');
    expect(parseMoney('1245,50 lei')).toBe(124550);
  });

  it('new users get the phone currency; older installs keep RON', () => {
    expect(resolveCurrency(null, false, 'GBP')).toBe('GBP');
    expect(resolveCurrency(null, false, 'XYZ')).toBe('EUR');
    expect(resolveCurrency(null, true, 'GBP')).toBe('RON');
    expect(resolveCurrency('USD', true, 'GBP')).toBe('USD');
  });

  it('every currency has a name in both languages', () => {
    for (const c of CURRENCIES) {
      const key = `currency.name.${c.code}` as keyof typeof en;
      expect(en[key]).toBeTruthy();
      expect(t(key)).toBeTruthy();
    }
  });
});

describe('promo codes', () => {
  it('MONEYAPP98 unlocks the ad-free version, in any case and with spaces', () => {
    expect(unlocksAdFree('MONEYAPP98')).toBe(true);
    expect(unlocksAdFree(' moneyapp98 ')).toBe(true);
    expect(unlocksAdFree('MONEYAPP99')).toBe(false);
    expect(unlocksAdFree('')).toBe(false);
  });
});
