import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { strFromU8, unzipSync } from 'fflate';

import { parseCoinyCsv, parseCsv } from '@/domain/csvImport';
import {
  parseMoneyManagerRows,
  parseSharedStrings,
  parseSheetRows,
  type ParsedImport,
} from '@/domain/moneyManagerImport';

/** Thrown when the chosen file is neither a Coiny CSV nor a Money Manager Excel export. */
export class NotMoneyManagerFile extends Error {}

/** Reads a Money Manager .xlsx export (first worksheet). */
export function readMoneyManagerXlsx(bytes: Uint8Array): ParsedImport {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (f) => f.name === 'xl/sharedStrings.xml' || f.name.startsWith('xl/worksheets/sheet'),
    });
  } catch {
    throw new NotMoneyManagerFile('not an xlsx file');
  }
  const sheetName = Object.keys(files)
    .filter((n) => n.startsWith('xl/worksheets/sheet'))
    .sort()[0];
  if (!sheetName) throw new NotMoneyManagerFile('no worksheet');
  const shared = files['xl/sharedStrings.xml'];
  const rows = parseSheetRows(
    strFromU8(files[sheetName]!),
    shared ? parseSharedStrings(strFromU8(shared)) : [],
  );
  try {
    return parseMoneyManagerRows(rows);
  } catch {
    throw new NotMoneyManagerFile('unexpected columns');
  }
}

export type ImportSource = 'csv' | 'moneyManager';

/**
 * Reads an import file: an .xlsx (zip, starts with "PK") is a Money Manager export, anything
 * else is read as Coiny's CSV.
 */
export function readImportFile(bytes: Uint8Array): { source: ImportSource; parsed: ParsedImport } {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b)
    return { source: 'moneyManager', parsed: readMoneyManagerXlsx(bytes) };
  try {
    return { source: 'csv', parsed: parseCoinyCsv(parseCsv(strFromU8(bytes))) };
  } catch {
    throw new NotMoneyManagerFile('not a Coiny CSV');
  }
}

/** Lets the user pick the file (any type: the old app saves its export without an extension). */
export async function pickImportFile(): Promise<{
  name: string;
  source: ImportSource;
  parsed: ParsedImport;
} | null> {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: '*/*' });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const bytes = await new File(asset.uri).bytes();
  return { name: asset.name, ...readImportFile(bytes) };
}
