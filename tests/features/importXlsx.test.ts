/**
 * @jest-environment node
 */
import { readFileSync } from 'fs';
import { join } from 'path';

import { strToU8, zipSync } from 'fflate';

import { NotMoneyManagerFile, readMoneyManagerXlsx } from '@/features/data/importMoneyManager';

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
});
