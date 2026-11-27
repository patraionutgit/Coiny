import { readFileSync } from 'fs';
import { join } from 'path';

import {
  excelSerialToLocal,
  parseMoneyManagerRows,
  parseSharedStrings,
  parseSheetRows,
  splitEmojiName,
} from '@/domain/moneyManagerImport';

const fixture = (name: string) => readFileSync(join(__dirname, '../fixtures', name), 'utf8');

describe('Money Manager import', () => {
  it('reads Excel dates as local wall time', () => {
    expect(excelSerialToLocal(46631.463159722225)).toBe('2027-09-01T11:07');
    expect(excelSerialToLocal(46171.26189618056)).toBe('2026-05-29T06:17');
  });

  it('splits the emoji from the category name and translates the English defaults', () => {
    expect(splitEmojiName('🧘🏼 Sănătate')).toEqual({ emoji: '🧘🏼', name: 'Sănătate' });
    expect(splitEmojiName('🍜 Mâncare și cumparaturi')).toEqual({
      emoji: '🍜',
      name: 'Mâncare și cumparaturi',
    });
    expect(splitEmojiName('Other')).toEqual({ emoji: '📦', name: 'Altele' });
    expect(splitEmojiName('💰 Salary')).toEqual({ emoji: '💰', name: 'Salariu' });
  });

  it('turns the export into transactions', () => {
    const rows = parseSheetRows(
      fixture('mm-sheet1.xml'),
      parseSharedStrings(fixture('mm-sharedStrings.xml')),
    );
    const { transactions, skipped } = parseMoneyManagerRows(rows);
    expect(skipped).toBe(1); // the transfer row
    expect(transactions).toEqual([
      {
        occurredAt: '2027-09-01T11:07',
        type: 'expense',
        amount: 32500,
        account: 'Card',
        category: { emoji: '🧘🏼', name: 'Sănătate' },
        subcategory: 'Dentist',
        note: 'Implant(2/12)',
      },
      {
        occurredAt: '2026-05-29T06:17',
        type: 'income',
        amount: 998300,
        account: 'Card Benzină',
        category: { emoji: '💰', name: 'Salariu' },
        subcategory: null,
        note: 'Salariu',
      },
      {
        occurredAt: '2026-05-29T12:42',
        type: 'expense',
        amount: 22250,
        account: 'Card',
        category: { emoji: '🍜', name: 'Mâncare și cumparaturi' },
        subcategory: 'Restaurante',
        note: 'Zema · la prânz',
      },
      {
        occurredAt: '2026-05-30T12:00',
        type: 'expense',
        amount: 2000,
        account: 'Card',
        category: { emoji: '📦', name: 'Altele' },
        subcategory: null,
        note: null,
      },
    ]);
  });

  it('refuses a file without the expected columns', () => {
    expect(() => parseMoneyManagerRows([{ A: 'Foo', B: 'Bar' }])).toThrow();
  });
});
