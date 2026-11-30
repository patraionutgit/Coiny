/**
 * Import from the "Money Manager" app's Excel export (Date, Account, Category, Subcategory,
 * Note, RON, Income/Expense, Description, Amount, Currency, …).
 *
 * Pure functions: reading the .xlsx (a zip) happens in the feature layer; this file turns the
 * sheet XML into rows and the rows into transactions ready to import.
 */
import { t } from '@/i18n';

import type { LocalDateTime } from './dates';
import type { Bani } from './money';

// ---------------------------------------------------------------- xlsx sheet → rows

function decodeXml(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

const textRuns = (xml: string) =>
  [...xml.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1] ?? '')).join('');

/** Shared strings table of an .xlsx (xl/sharedStrings.xml). */
export function parseSharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textRuns(m[1] ?? ''));
}

/** Rows of a worksheet as { column letter → text }. */
export function parseSheetRows(sheetXml: string, shared: readonly string[]): Record<string, string>[] {
  return [...sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((row) => {
    const cells: Record<string, string> = {};
    for (const c of (row[1] ?? '').matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const [, col = '', attrs = '', inner = ''] = c;
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      const inline = /<is>([\s\S]*?)<\/is>/.exec(inner)?.[1];
      if (/t="s"/.test(attrs) && v !== undefined) cells[col] = shared[Number(v)] ?? '';
      else if (inline !== undefined) cells[col] = textRuns(inline);
      else if (v !== undefined) cells[col] = decodeXml(v);
    }
    return cells;
  });
}

// ---------------------------------------------------------------- rows → transactions

export type ImportedCategory = { emoji: string; name: string };

/** One row to import (from the Money Manager export or Coiny's own CSV). */
export type ImportedTransaction = {
  occurredAt: LocalDateTime;
  type: 'expense' | 'income' | 'transfer';
  amount: Bani;
  account: string;
  /** Transfers only: the destination account's name. */
  toAccount?: string | null;
  /** Transfers only. */
  fee?: Bani;
  /** null for transfers. */
  category: ImportedCategory | null;
  subcategory: string | null;
  vendor?: string | null;
  note: string | null;
};

export type ParsedImport = {
  transactions: ImportedTransaction[];
  /** Rows that could not be read (no date or amount) or are not income/expense (transfers). */
  skipped: number;
};

/** The old app's English default categories, renamed to Coiny's defaults (in the UI language). */
const RENAMES: Record<string, () => string> = {
  Other: () => t('seed.other'),
  Salary: () => t('seed.salary'),
};
const DEFAULT_EMOJI: Record<string, string> = { Other: '📦', Salary: '💰' };

/**
 * Splits the emoji from the name: "🧘🏼 Health" → { emoji: "🧘🏼", name: "Health" }; a name
 * without an emoji gets a default one.
 */
export function splitEmojiName(text: string): ImportedCategory {
  const trimmed = text.trim();
  const match = /^((?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Emoji_Component}|‍|️)+)\s*(.*)$/u.exec(
    trimmed,
  );
  const rawName = (match ? match[2] : trimmed) || trimmed;
  const name = RENAMES[rawName]?.() ?? rawName;
  const emoji = match?.[1]?.trim() || DEFAULT_EMOJI[rawName] || '📦';
  return { emoji, name };
}

/**
 * Excel date serial (days since 1899-12-30, local wall time) → "YYYY-MM-DDTHH:mm".
 * 46631.4631597 → "2027-09-01T11:06".
 */
export function excelSerialToLocal(serial: number): LocalDateTime | null {
  if (!Number.isFinite(serial) || serial <= 0) return null;
  const minutes = Math.round(serial * 24 * 60);
  const date = new Date(Date.UTC(1899, 11, 30) + minutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(
    date.getUTCHours(),
  )}:${pad(date.getUTCMinutes())}`;
}

/** Also accepts dates written as text ("2026-05-29 09:17" or "29.05.2026 09:17"). */
function readDate(value: string | undefined): LocalDateTime | null {
  if (!value) return null;
  const v = value.trim();
  if (/^\d+(\.\d+)?$/.test(v)) return excelSerialToLocal(Number(v));
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(v);
  if (m) return `${m[1]}-${m[2]}-${m[3]}T${(m[4] ?? '12').padStart(2, '0')}:${m[5] ?? '00'}`;
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(v);
  if (m)
    return `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}T${(m[4] ?? '12').padStart(2, '0')}:${m[5] ?? '00'}`;
  return null;
}

function readAmount(value: string | undefined): Bani | null {
  if (!value) return null;
  const n = Number(value.trim().replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n === 0) return null;
  return Math.round(Math.abs(n) * 100);
}

/** Finds a column by its header name (first match). */
function columnOf(header: Record<string, string>, ...names: string[]): string | undefined {
  const wanted = names.map((n) => n.toLowerCase());
  return Object.keys(header).find((col) => wanted.includes((header[col] ?? '').trim().toLowerCase()));
}

/** Rows (first one = header) → transactions. Throws if the columns are not a Money Manager export. */
export function parseMoneyManagerRows(rows: readonly Record<string, string>[]): ParsedImport {
  const header = rows[0];
  if (!header) throw new Error('empty');
  // The old app exports English or Romanian column names, depending on its language.
  const col = {
    date: columnOf(header, 'Date', 'Data'),
    account: columnOf(header, 'Account', 'Cont'),
    category: columnOf(header, 'Category', 'Categorie'),
    sub: columnOf(header, 'Subcategory', 'Subcategorie'),
    note: columnOf(header, 'Note', 'Notă', 'Nota'),
    type: columnOf(header, 'Income/Expense', 'Venit/Cheltuială'),
    description: columnOf(header, 'Description', 'Descriere'),
    amount: columnOf(header, 'Amount', 'Sumă', 'Suma', 'RON'),
  };
  if (!col.date || !col.account || !col.category || !col.type || !col.amount) {
    throw new Error('not a Money Manager export');
  }
  const transactions: ImportedTransaction[] = [];
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const typeText = (row[col.type] ?? '').trim().toLowerCase();
    const type =
      typeText === 'expense' || typeText === 'exp.' ? 'expense' : typeText === 'income' ? 'income' : null;
    const occurredAt = readDate(row[col.date]);
    const amount = readAmount(row[col.amount]);
    const account = (row[col.account] ?? '').trim();
    const categoryText = (row[col.category] ?? '').trim();
    if (!type || !occurredAt || amount === null || !account || !categoryText) {
      if (Object.keys(row).length > 0) skipped++;
      continue;
    }
    const note = [row[col.note ?? '']?.trim(), row[col.description ?? '']?.trim()]
      .filter(Boolean)
      .join(' · ');
    transactions.push({
      occurredAt,
      type,
      amount,
      account,
      category: splitEmojiName(categoryText),
      subcategory: (col.sub ? row[col.sub]?.trim() : '') || null,
      note: note || null,
    });
  }
  return { transactions, skipped };
}
