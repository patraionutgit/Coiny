import { buildCsv } from '@/features/data/csv';

describe('buildCsv', () => {
  it('writes a BOM, header and Romanian-formatted rows', () => {
    const csv = buildCsv([
      {
        occurredAt: '2026-11-26T19:00',
        type: 'expense',
        amount: 124550,
        currency: 'RON',
        account: 'Revolut Credit',
        toAccount: null,
        category: 'Mâncare',
        subcategory: 'Cumpărături',
        vendor: 'Lidl',
        note: 'pâine; lapte',
      },
      {
        occurredAt: '2026-11-25T09:00',
        type: 'transfer',
        amount: 50000,
        currency: 'RON',
        account: 'ING',
        toAccount: 'Economii',
        category: null,
        subcategory: null,
        vendor: null,
        note: 'zis "lunar"',
        fee: 250,
      },
    ]);
    const lines = csv.split('\r\n');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines[0]).toBe(
      '﻿data;ora;tip;suma;moneda;cont;cont_destinatie;categorie;subcategorie;vanzator;nota;comision',
    );
    expect(lines[1]).toBe(
      '2026-11-26;19:00;cheltuiala;1245,50;RON;Revolut Credit;;Mâncare;Cumpărături;Lidl;"pâine; lapte";',
    );
    expect(lines[2]).toBe('2026-11-25;09:00;transfer;500,00;RON;ING;Economii;;;;"zis ""lunar""";2,50');
  });
});
