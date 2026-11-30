import { formatMoney, MINUS, parseMoney, spokenMoney, sumBani } from '@/domain/money';

describe('formatMoney', () => {
  it('formats with thousands dots and comma decimals', () => {
    expect(formatMoney(124550)).toBe('1.245,50 lei');
    expect(formatMoney(3441910)).toBe('34.419,10 lei');
  });

  it('omits ,00 on whole amounts by default', () => {
    expect(formatMoney(3520000)).toBe('35.200 lei');
    expect(formatMoney(19900)).toBe('199 lei');
    expect(formatMoney(0)).toBe('0 lei');
  });

  it('always shows two decimals when asked', () => {
    expect(formatMoney(19900, { decimals: 'always' })).toBe('199,00 lei');
    expect(formatMoney(5, { decimals: 'always' })).toBe('0,05 lei');
  });

  it('uses the real minus sign and optional plus', () => {
    expect(formatMoney(-4550)).toBe(`${MINUS}45,50 lei`);
    expect(formatMoney(3520000, { sign: 'always' })).toBe('+35.200 lei');
    expect(formatMoney(-4550, { sign: 'none' })).toBe('45,50 lei');
    expect(formatMoney(0, { sign: 'always' })).toBe('0 lei');
  });

  it('can drop the currency suffix', () => {
    expect(formatMoney(78090, { currency: false })).toBe('780,90');
  });

  it('formats millions', () => {
    expect(formatMoney(123456789)).toBe('1.234.567,89 lei');
  });

  it('rejects non-integer amounts', () => {
    expect(() => formatMoney(45.5)).toThrow();
  });
});

describe('parseMoney', () => {
  it.each([
    ['1.245,50', 124550],
    ['45,5', 4550],
    ['45,50 lei', 4550],
    ['35200', 3520000],
    ['35.200', 3520000],
    ['0,05', 5],
    [`${MINUS}12`, -1200],
    ['-12,3', -1230],
    ['+7', 700],
    ['45.50', 4550],
    ['1,245.50', 124550],
    ['1,234', 123400],
  ])('parses %s', (text, expected) => {
    expect(parseMoney(text)).toBe(expected);
  });

  it.each(['', 'abc', '12,', '1.24,5', '1..2', '1,2,3', '4.567,123'])('rejects %s', (text) => {
    expect(parseMoney(text)).toBeNull();
  });
});

describe('sumBani', () => {
  it('sums integers exactly', () => {
    expect(sumBani([4550, 7500, 12000])).toBe(24050);
    expect(sumBani([10, 20])).toBe(30);
  });
});

describe('spokenMoney', () => {
  it.each([
    [-4550, 'minus 45 de lei și 50 de bani'],
    [100, '1 leu'],
    [200, '2 lei'],
    [1900, '19 lei'],
    [10100, '101 lei'],
    [12000, '120 de lei'],
    [5, '5 bani'],
    [101, '1 leu și 1 ban'],
    [0, '0 lei'],
  ])('reads %i as "%s"', (amount, expected) => {
    expect(spokenMoney(amount)).toBe(expected);
  });
});
