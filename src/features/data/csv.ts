import { datePart, timePart } from '@/domain/dates';
import { formatMoney } from '@/domain/money';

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
  'data',
  'ora',
  'tip',
  'suma',
  'moneda',
  'cont',
  'cont_destinatie',
  'categorie',
  'subcategorie',
  'vanzator',
  'nota',
  'comision',
];
const TYPE_LABEL = { expense: 'cheltuiala', income: 'venit', transfer: 'transfer' } as const;

/** Quotes a field when it contains the separator, quotes or line breaks. */
function field(value: string | null): string {
  const text = value ?? '';
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * CSV for Romanian Excel: UTF-8 BOM, `;` separator, comma decimals, one row per transaction.
 * Amounts are positive; the `tip` column says the direction.
 */
export function buildCsv(rows: readonly CsvRow[]): string {
  const lines = [HEADER.join(';')];
  for (const r of rows) {
    lines.push(
      [
        datePart(r.occurredAt),
        timePart(r.occurredAt),
        TYPE_LABEL[r.type],
        formatMoney(r.amount, { currency: false, sign: 'none', decimals: 'always' }).replace(/\./g, ''),
        r.currency,
        r.account,
        r.toAccount,
        r.category,
        r.subcategory,
        r.vendor,
        r.note,
        r.type === 'transfer' && r.fee
          ? formatMoney(r.fee, { currency: false, sign: 'none', decimals: 'always' }).replace(/\./g, '')
          : '',
      ]
        .map((v) => field(v))
        .join(';'),
    );
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}
