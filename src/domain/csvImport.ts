/**
 * Import of Coiny's own CSV export (Settings → Export CSV): UTF-8 with BOM, `;` separator, comma
 * decimals, columns date;time;type;amount;currency;account;to_account;category;subcategory;
 * vendor;note[;fee] (older exports with Romanian column names also work). A file re-saved by
 * Excel with `,` separators also works.
 */
import { parseMoney } from './money';
import type { ImportedTransaction, ParsedImport } from './moneyManagerImport';
import { normalizeName } from './vendors';

/** Splits CSV text into rows of fields (quotes, doubled quotes and line breaks inside quotes). */
export function parseCsv(text: string, separator?: string): string[][] {
  const body = text.replace(/^﻿/, '');
  const firstLine = body.split(/\r?\n/, 1)[0] ?? '';
  const sep = separator ?? (firstLine.split(';').length >= firstLine.split(',').length ? ';' : ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i]!;
    if (quoted) {
      if (c === '"' && body[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === sep) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && body[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

/**
 * Column names and type values: the current English ones, plus the ones written by the first
 * versions of Coiny (which exported Romanian headers), so old exports still import.
 */
const COLUMNS = {
  date: ['date', 'data'],
  time: ['time', 'ora'],
  type: ['type', 'tip'],
  amount: ['amount', 'suma'],
  account: ['account', 'cont'],
  toAccount: ['to_account', 'cont_destinatie'],
  category: ['category', 'categorie'],
  sub: ['subcategory', 'subcategorie'],
  vendor: ['vendor', 'vanzator'],
  note: ['note', 'nota'],
  fee: ['fee', 'comision'],
} as const;

const TYPES: Record<string, ImportedTransaction['type']> = {
  expense: 'expense',
  income: 'income',
  transfer: 'transfer',
  cheltuiala: 'expense',
  venit: 'income',
};

/** "1.245,50" or "1245.50" → bani; null when not a positive amount. */
function readAmount(text: string | undefined): number | null {
  const t = (text ?? '').trim().replace(/\s/g, '');
  if (!t) return null;
  const value = /^\d+(\.\d{1,2})?$/.test(t) ? parseMoney(t.replace('.', ',')) : parseMoney(t);
  return value !== null && value > 0 ? value : null;
}

/** CSV rows (first = header) → transactions. Throws when the header is not Coiny's. */
export function parseCoinyCsv(rows: readonly string[][]): ParsedImport {
  const header = (rows[0] ?? []).map((h) => normalizeName(h).replace(/\s+/g, '_'));
  const at = (names: readonly string[]) => header.findIndex((h) => names.includes(h));
  const col = {
    date: at(COLUMNS.date),
    time: at(COLUMNS.time),
    type: at(COLUMNS.type),
    amount: at(COLUMNS.amount),
    account: at(COLUMNS.account),
    toAccount: at(COLUMNS.toAccount),
    category: at(COLUMNS.category),
    sub: at(COLUMNS.sub),
    vendor: at(COLUMNS.vendor),
    note: at(COLUMNS.note),
    fee: at(COLUMNS.fee),
  };
  if (col.date < 0 || col.type < 0 || col.amount < 0 || col.account < 0) throw new Error('not a Coiny CSV');
  const get = (r: readonly string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '');

  const transactions: ImportedTransaction[] = [];
  let skipped = 0;
  for (const r of rows.slice(1)) {
    const type = TYPES[normalizeName(get(r, col.type))];
    const date = get(r, col.date);
    const time = get(r, col.time) || '12:00';
    const amount = readAmount(get(r, col.amount));
    const account = get(r, col.account);
    const toAccount = get(r, col.toAccount) || null;
    const category = get(r, col.category);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{1,2}:\d{2}$/.test(time);
    if (
      !type ||
      !validDate ||
      amount === null ||
      !account ||
      (type === 'transfer' ? !toAccount : !category)
    ) {
      skipped++;
      continue;
    }
    transactions.push({
      occurredAt: `${date}T${time.padStart(5, '0')}`,
      type,
      amount,
      account,
      toAccount: type === 'transfer' ? toAccount : null,
      fee: type === 'transfer' ? (readAmount(get(r, col.fee)) ?? 0) : 0,
      category: type === 'transfer' ? null : { emoji: '📦', name: category },
      subcategory: type === 'transfer' ? null : get(r, col.sub) || null,
      vendor: type === 'transfer' ? null : get(r, col.vendor) || null,
      note: get(r, col.note) || null,
    });
  }
  return { transactions, skipped };
}
