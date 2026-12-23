/** Search and filters for the Transactions list (in memory: a person's transactions are few). */
import { formatPlain, parseMoney, type Bani } from './money';
import type { TransactionType } from './transfers';
import { normalizeName } from './vendors';

export type TxnFilter = {
  query: string;
  type: 'all' | TransactionType;
  accountId: string | null;
  /** A main category matches its subcategories too. */
  categoryId: string | null;
};

export const NO_FILTER: TxnFilter = { query: '', type: 'all', accountId: null, categoryId: null };

export type Searchable = {
  type: TransactionType;
  amount: Bani;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  parentCategoryId: string | null;
  vendorName: string | null;
  note: string | null;
  categoryName: string | null;
  parentCategoryName: string | null;
  accountName: string;
  toAccountName: string | null;
};

/** Number of filters set in the filter sheet (the search text is not counted). */
export function activeFilterCount(f: TxnFilter): number {
  return (f.type !== 'all' ? 1 : 0) + (f.accountId ? 1 : 0) + (f.categoryId ? 1 : 0);
}

export function isFiltering(f: TxnFilter): boolean {
  return f.query.trim() !== '' || activeFilterCount(f) > 0;
}

/**
 * Tapping Income or Expenses in the summary: shows only that type, or everything again when it
 * is already on. A chosen category of the other kind is dropped, since it would match nothing.
 */
export function toggleType(
  f: TxnFilter,
  type: 'income' | 'expense',
  categoryKind: 'income' | 'expense' | null,
): TxnFilter {
  if (f.type === type) return { ...f, type: 'all' };
  return { ...f, type, categoryId: categoryKind === type ? f.categoryId : null };
}

function matchesToken(item: Searchable, token: string): boolean {
  const texts = [
    item.vendorName,
    item.note,
    item.categoryName,
    item.parentCategoryName,
    item.accountName,
    item.toAccountName,
  ];
  if (texts.some((text) => text && normalizeName(text).includes(token))) return true;
  // Amounts: "45,50" or "45.5" finds 45,50 lei exactly; "45" also finds 45,50 and 1.245.
  const parsed = /^[\d.,]+$/.test(token) ? parseMoney(token) : null;
  if (parsed !== null && parsed === item.amount) return true;
  return /^\d+$/.test(token) && formatPlain(item.amount).replace(/[.,]/g, '').includes(token);
}

/** Every word of the query must match (vendor, note, category, account or amount). */
export function matchesFilter(item: Searchable, f: TxnFilter): boolean {
  if (f.type !== 'all' && item.type !== f.type) return false;
  if (f.accountId && item.accountId !== f.accountId && item.toAccountId !== f.accountId) return false;
  if (f.categoryId && item.categoryId !== f.categoryId && item.parentCategoryId !== f.categoryId)
    return false;
  const tokens = normalizeName(f.query).split(/\s+/).filter(Boolean);
  return tokens.every((token) => matchesToken(item, token));
}
