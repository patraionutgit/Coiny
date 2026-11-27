/**
 * @jest-environment node
 */
import { seedDemo } from '@/db/demo';
import { seedDefaults } from '@/db/seed';
import { parseCoinyCsv, parseCsv } from '@/domain/csvImport';
import { buildCsv } from '@/features/data/csv';
import { planImport, runImport } from '@/repositories/importData';
import { listForExport } from '@/repositories/transactions';

import { createTestDb } from '../helpers/db';

describe('parseCsv', () => {
  it('handles BOM, quotes, doubled quotes, separators and line breaks inside quotes', () => {
    const text = '﻿a;b;c\r\n1;"x; y";"zis ""da"""\r\n2;"două\nrânduri";\r\n';
    expect(parseCsv(text)).toEqual([
      ['a', 'b', 'c'],
      ['1', 'x; y', 'zis "da"'],
      ['2', 'două\nrânduri', ''],
    ]);
  });

  it('detects a comma separator (file re-saved by Excel)', () => {
    expect(parseCsv('a,b\n1,2\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('parseCoinyCsv', () => {
  const header =
    'data;ora;tip;suma;moneda;cont;cont_destinatie;categorie;subcategorie;vanzator;nota;comision';

  it('reads expenses, incomes and transfers with fees', () => {
    const csv = [
      header,
      '2026-11-26;19:00;cheltuiala;1.245,50;RON;Revolut Credit;;Mâncare;Cumpărături;Lidl;"pâine; lapte";',
      '2026-11-10;09:00;venit;35200,00;RON;ING;;Salariu;;;;',
      '2026-11-25;09:00;transfer;500,00;RON;ING;Economii;;;;lunar;2,50',
      '2026-11-25;;cheltuiala;abc;RON;ING;;Mâncare;;;;',
    ].join('\r\n');
    const { transactions, skipped } = parseCoinyCsv(parseCsv(csv));
    expect(skipped).toBe(1);
    expect(transactions).toEqual([
      {
        occurredAt: '2026-11-26T19:00',
        type: 'expense',
        amount: 124550,
        account: 'Revolut Credit',
        toAccount: null,
        fee: 0,
        category: { emoji: '📦', name: 'Mâncare' },
        subcategory: 'Cumpărături',
        vendor: 'Lidl',
        note: 'pâine; lapte',
      },
      {
        occurredAt: '2026-11-10T09:00',
        type: 'income',
        amount: 3520000,
        account: 'ING',
        toAccount: null,
        fee: 0,
        category: { emoji: '📦', name: 'Salariu' },
        subcategory: null,
        vendor: null,
        note: null,
      },
      {
        occurredAt: '2026-11-25T09:00',
        type: 'transfer',
        amount: 50000,
        account: 'ING',
        toAccount: 'Economii',
        fee: 250,
        category: null,
        subcategory: null,
        vendor: null,
        note: 'lunar',
      },
    ]);
  });

  it('refuses other CSV files', () => {
    expect(() => parseCoinyCsv(parseCsv('name,email\nA,b\n'))).toThrow();
  });
});

describe('export → import round trip', () => {
  it('a fresh install gets the same transactions back, and a second import adds nothing', async () => {
    const source = await createTestDb();
    seedDemo(source);
    const exported = listForExport(source);
    const parsed = parseCoinyCsv(parseCsv(buildCsv(exported)));
    expect(parsed.skipped).toBe(0);

    const target = await createTestDb();
    seedDefaults(target);
    const plan = planImport(target, parsed.transactions, '2026-11-27');
    expect(plan.transfers).toBe(1);
    expect(plan.newCategories).toBe(0); // the demo uses the default categories
    const mapping = Object.fromEntries(plan.accounts.map((a) => [a.name, null]));

    const first = runImport(target, parsed.transactions, {
      accountMapping: mapping,
      replaceCategories: false,
    });
    expect(first).toMatchObject({
      imported: exported.length,
      duplicates: 0,
      accountsCreated: 4,
      categoriesCreated: 0,
    });

    const strip = (rows: ReturnType<typeof listForExport>) =>
      rows.map(({ occurredAt, type, amount, account, toAccount, category, subcategory, vendor, note, fee }) =>
        [occurredAt, type, amount, account, toAccount, category, subcategory, vendor, note, fee].join('|'),
      );
    expect(strip(listForExport(target)).sort()).toEqual(strip(exported).sort());

    // Accounts are matched by name the second time.
    const again = planImport(target, parsed.transactions, '2026-11-27');
    const second = runImport(target, parsed.transactions, {
      accountMapping: Object.fromEntries(again.accounts.map((a) => [a.name, a.suggested])),
      replaceCategories: false,
    });
    expect(second).toMatchObject({ imported: 0, duplicates: exported.length, accountsCreated: 0 });
  });
});
