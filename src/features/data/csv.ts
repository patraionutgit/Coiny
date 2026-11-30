import { datePart, timePart } from '@/domain/dates';
import { formatPlain } from '@/domain/money';

export type CsvRow = {
  occurredAt: string;
  type: 'expense' | 'income' | 'transfer';
  amount: number;
  currency: string;
  account: string;
  toAccount: string | null;
  category: string | null;
  subcategory: string | null;
  vendor: string | null;
  note: string | null;
  fee?: number;
};

const HEADER = [
  'date',
  'time',
  'type',
  'amount',
  'currency',
  'account',
  'to_account',
  'category',
  'subcategory',
  'vendor',
  'note',
  'fee',
];

/** Quotes a field when it contains the separator, quotes or line breaks. */
function field(value: string | null): string {
  const text = value ?? '';
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * CSV for Excel: UTF-8 BOM, `;` separator, comma decimals, one row per transaction.
 * Amounts are positive; the `type` column (expense / income / transfer) says the direction.
 */
export function buildCsv(rows: readonly CsvRow[]): string {
  const lines = [HEADER.join(';')];
  for (const r of rows) {
    lines.push(
      [
        datePart(r.occurredAt),
        timePart(r.occurredAt),
        r.type,
        formatPlain(Math.abs(r.amount), { decimal: ',', decimals: 'always' }),
        r.currency,
        r.account,
        r.toAccount,
        r.category,
        r.subcategory,
        r.vendor,
        r.note,
        r.type === 'transfer' && r.fee ? formatPlain(r.fee, { decimal: ',', decimals: 'always' }) : '',
      ]
        .map((v) => field(v))
        .join(';'),
    );
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}
