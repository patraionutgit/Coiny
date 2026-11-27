/**
 * @jest-environment node
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import { strToU8, zipSync } from 'fflate';

import {
  NotMoneyManagerFile,
  readImportFile,
  readMoneyManagerXlsx,
} from '@/features/data/importMoneyManager';

jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-file-system', () => ({}));

const fixture = (name: string) => readFileSync(join(__dirname, '../fixtures', name), 'utf8');

describe('reading the .xlsx', () => {
  it('unzips the workbook and parses the first sheet', () => {
    const xlsx = zipSync({
      'xl/sharedStrings.xml': strToU8(fixture('mm-sharedStrings.xml')),
      'xl/worksheets/sheet1.xml': strToU8(fixture('mm-sheet1.xml')),
    });
    const parsed = readMoneyManagerXlsx(xlsx);
    expect(parsed.transactions).toHaveLength(4);
    expect(parsed.skipped).toBe(1);
  });

  it('refuses other files', () => {
    expect(() => readMoneyManagerXlsx(strToU8('not a zip'))).toThrow(NotMoneyManagerFile);
  });

  it('tells a Coiny CSV from a Money Manager workbook', () => {
    const csv = strToU8(
      [
        '﻿data;ora;tip;suma;moneda;cont;cont_destinatie;categorie;subcategorie;vanzator;nota',
        '2026-11-26;19:00;cheltuiala;45,50;RON;Card;;Mâncare;;Lidl;',
      ].join('\r\n'),
    );
    expect(readImportFile(csv)).toMatchObject({ source: 'csv', parsed: { skipped: 0 } });
    const xlsx = zipSync({
      'xl/sharedStrings.xml': strToU8(fixture('mm-sharedStrings.xml')),
      'xl/worksheets/sheet1.xml': strToU8(fixture('mm-sheet1.xml')),
    });
    expect(readImportFile(xlsx).source).toBe('moneyManager');
  });
});
