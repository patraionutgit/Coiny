import { and, desc, eq, gte, isNull, lt, or } from 'drizzle-orm';

import {
  accounts,
  categories,
  recurringRules,
  transactions,
  vendors,
  type TransactionRow,
} from '@/db/schema';
import type { AppDb } from '@/db/types';
import { copyFields } from '@/domain/copy';
import { addDays, datePart, type LocalDate, type LocalDateTime } from '@/domain/dates';
import type { Bani } from '@/domain/money';
import type { DateRange } from '@/domain/periods';
import { occurrenceIndex } from '@/domain/recurrence';
import { effectOf, type Effect, type TransactionType, type View } from '@/domain/transfers';
import { newId, nowUtc } from '@/utils/id';

import { recordVendorUse } from './vendors';

export type TransactionInput = {
  type: TransactionType;
  amount: Bani;
  accountId: string;
  toAccountId?: string | null;
  fee?: Bani;
  categoryId?: string | null;
  vendorName?: string | null;
  note?: string | null;
  occurredAt: LocalDateTime;
  receiptUri?: string | null;
  /** Set on transactions created by a recurring rule; left unchanged by updates. */
  recurringRuleId?: string;
};

export class TransactionValidationError extends Error {}

function validate(input: TransactionInput): void {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new TransactionValidationError('Amount must be a positive integer number of bani');
  }
  if (input.type === 'transfer') {
    if (!input.toAccountId) throw new TransactionValidationError('Transfer needs a destination account');
    if (input.toAccountId === input.accountId) {
      throw new TransactionValidationError('Transfer accounts must differ');
    }
  } else if (!input.categoryId) {
    throw new TransactionValidationError('Expense and income need a category');
  }
}

function toColumns(db: AppDb, input: TransactionInput) {
  const isTransfer = input.type === 'transfer';
  const categoryId = isTransfer ? null : (input.categoryId ?? null);
  return {
    type: input.type,
    amount: input.amount,
    accountId: input.accountId,
    toAccountId: isTransfer ? (input.toAccountId ?? null) : null,
    fee: isTransfer ? (input.fee ?? 0) : 0,
    categoryId,
    vendorId: input.vendorName ? recordVendorUse(db, input.vendorName, categoryId) : null,
    note: input.note?.trim() || null,
    occurredAt: input.occurredAt,
    receiptUri: input.receiptUri ?? null,
    recurringRuleId: input.recurringRuleId,
  };
}

/** Inserts a validated transaction (callers wrap it in a database transaction). */
export function insertTransaction(db: AppDb, input: TransactionInput): string {
  validate(input);
  const id = newId();
  db.insert(transactions)
    .values({ id, ...toColumns(db, input) })
    .run();
  return id;
}

export function createTransaction(db: AppDb, input: TransactionInput): string {
  validate(input);
  let id = '';
  db.transaction((tx) => {
    id = insertTransaction(tx, input);
  });
  return id;
}

export function updateTransaction(db: AppDb, id: string, input: TransactionInput): void {
  validate(input);
  db.transaction((tx) => {
    tx.update(transactions)
      .set({ ...toColumns(tx, input), updatedAt: nowUtc() })
      .where(eq(transactions.id, id))
      .run();
  });
}

export function getTransaction(db: AppDb, id: string): TransactionRow | undefined {
  return db.select().from(transactions).where(eq(transactions.id, id)).get();
}

export function deleteTransaction(db: AppDb, id: string): void {
  db.update(transactions).set({ deletedAt: nowUtc() }).where(eq(transactions.id, id)).run();
}

/** Undo of a delete. */
export function restoreTransaction(db: AppDb, id: string): void {
  db.update(transactions).set({ deletedAt: null, updatedAt: nowUtc() }).where(eq(transactions.id, id)).run();
}

/** "Copiază pe altă zi": new row on `targetDate`, same time and fields, no receipt. */
export function copyTransactionToDate(db: AppDb, id: string, targetDate: LocalDate): string {
  const original = getTransaction(db, id);
  if (!original) throw new TransactionValidationError(`Transaction ${id} not found`);
  const fields = {
    id: original.id,
    type: original.type,
    amount: original.amount,
    accountId: original.accountId,
    toAccountId: original.toAccountId,
    fee: original.fee,
    categoryId: original.categoryId,
    vendorId: original.vendorId,
    note: original.note,
    occurredAt: original.occurredAt,
    receiptUri: original.receiptUri,
  };
  const newRowId = newId();
  db.insert(transactions)
    .values({ ...copyFields(fields, targetDate), id: newRowId })
    .run();
  return newRowId;
}

export type TransactionListItem = {
  id: string;
  type: TransactionType;
  amount: Bani;
  fee: Bani;
  accountId: string;
  toAccountId: string | null;
  occurredAt: LocalDateTime;
  note: string | null;
  receiptUri: string | null;
  accountName: string;
  accountEmoji: string;
  toAccountName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryEmoji: string | null;
  categoryTint: string | null;
  categoryColor: string | null;
  parentCategoryId: string | null;
  parentCategoryName: string | null;
  vendorName: string | null;
  /** Installment plans: this row's number and the total ("1/3"). */
  installment: { n: number; total: number } | null;
  effect: Effect;
};

export type ListFilter = { range: DateRange; view: View; categoryId?: string };

/** Transactions in a date range visible in the view, newest first, with display fields joined. */
export function listTransactions(db: AppDb, { range, view, categoryId }: ListFilter): TransactionListItem[] {
  const accountFilter =
    view.kind === 'account'
      ? or(eq(transactions.accountId, view.accountId), eq(transactions.toAccountId, view.accountId))
      : undefined;
  const categoryFilter = categoryId
    ? or(eq(transactions.categoryId, categoryId), eq(categories.parentId, categoryId))
    : undefined;

  const rows = db
    .select({ t: transactions, vendorName: vendors.name })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(vendors, eq(transactions.vendorId, vendors.id))
    .where(
      and(
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, range.start),
        lt(transactions.occurredAt, range.end),
        accountFilter,
        categoryFilter,
      ),
    )
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
    .all();

  // Installment plans, to number their rows ("1/3").
  const plans = new Map(
    db
      .select()
      .from(recurringRules)
      .all()
      .filter((r) => r.installmentsTotal !== null)
      .map((r) => [r.id, r]),
  );
  const installmentOf = (ruleId: string, date: LocalDate) => {
    const plan = plans.get(ruleId);
    if (!plan || plan.installmentsTotal === null) return null;
    const n = occurrenceIndex({ startDate: plan.startDate, frequency: plan.frequency }, date) + 1;
    return n <= plan.installmentsTotal ? { n, total: plan.installmentsTotal } : null;
  };

  // Accounts and categories are small tables: look names up in memory.
  const accountById = new Map(
    db
      .select()
      .from(accounts)
      .all()
      .map((a) => [a.id, a]),
  );
  const categoryById = new Map(
    db
      .select()
      .from(categories)
      .all()
      .map((c) => [c.id, c]),
  );

  return rows
    .map(({ t, vendorName }) => {
      const account = accountById.get(t.accountId);
      const category = t.categoryId ? categoryById.get(t.categoryId) : undefined;
      const parent = category?.parentId ? categoryById.get(category.parentId) : undefined;
      return {
        id: t.id,
        type: t.type,
        amount: t.amount,
        fee: t.fee,
        accountId: t.accountId,
        toAccountId: t.toAccountId,
        occurredAt: t.occurredAt,
        note: t.note,
        receiptUri: t.receiptUri,
        accountName: account?.name ?? '',
        accountEmoji: account?.emoji ?? '',
        toAccountName: t.toAccountId ? (accountById.get(t.toAccountId)?.name ?? null) : null,
        categoryId: t.categoryId,
        categoryName: category?.name ?? null,
        // Subcategories show the parent's emoji and tint.
        categoryEmoji: (parent ?? category)?.emoji ?? null,
        categoryTint: (parent ?? category)?.tint ?? null,
        categoryColor: (parent ?? category)?.color ?? null,
        parentCategoryId: parent?.id ?? null,
        parentCategoryName: parent?.name ?? null,
        vendorName,
        installment: t.recurringRuleId ? installmentOf(t.recurringRuleId, datePart(t.occurredAt)) : null,
        effect: effectOf(t, view),
      };
    })
    .filter((item) => item.effect.visible);
}

export type DayGroup = {
  date: LocalDate;
  /** Signed total of the day. */
  total: Bani;
  /** What came in and what went out that day (both positive), shown apart in day headers. */
  income: Bani;
  expenses: Bani;
  items: TransactionListItem[];
};

/** Groups a newest-first list by day with each day's totals. */
export function groupByDay(items: readonly TransactionListItem[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const item of items) {
    const date = datePart(item.occurredAt);
    let group = groups[groups.length - 1];
    if (!group || group.date !== date)
      groups.push((group = { date, total: 0, income: 0, expenses: 0, items: [] }));
    group.items.push(item);
    if (!item.effect.countsInTotal) continue;
    group.total += item.effect.signed;
    if (item.effect.signed > 0) group.income += item.effect.signed;
    else group.expenses -= item.effect.signed;
  }
  return groups;
}

/** "Urmează": dated after today, so not spent (or received) yet. */
export function isUpcoming(item: { occurredAt: LocalDateTime }, today: LocalDate): boolean {
  return datePart(item.occurredAt) > today;
}

/**
 * Row title: vendor, else note, else category (subcategory shown as "Parent › Sub"); for an
 * installment, its number: "BCR (1/3)".
 */
export function rowTitle(item: TransactionListItem): string {
  const base =
    item.type === 'transfer'
      ? `${item.accountName} → ${item.toAccountName ?? ''}`
      : (item.vendorName ?? item.note ?? item.categoryName ?? '');
  return item.installment ? `${base} (${item.installment.n}/${item.installment.total})` : base;
}

/** One transaction as a list item (for summaries such as the copy sheet). */
export function getTransactionItem(db: AppDb, id: string, view: View): TransactionListItem | undefined {
  const row = getTransaction(db, id);
  if (!row || row.deletedAt) return undefined;
  const day = datePart(row.occurredAt);
  return listTransactions(db, { range: { start: day, end: addDays(day, 1) }, view }).find((i) => i.id === id);
}

/** All live transactions, oldest first, with names for the CSV export. */
export function listForExport(db: AppDb) {
  const accountById = new Map(
    db
      .select()
      .from(accounts)
      .all()
      .map((a) => [a.id, a]),
  );
  const categoryById = new Map(
    db
      .select()
      .from(categories)
      .all()
      .map((c) => [c.id, c]),
  );
  const vendorById = new Map(
    db
      .select()
      .from(vendors)
      .all()
      .map((v) => [v.id, v.name]),
  );
  return db
    .select()
    .from(transactions)
    .where(isNull(transactions.deletedAt))
    .orderBy(transactions.occurredAt)
    .all()
    .map((t) => {
      const category = t.categoryId ? categoryById.get(t.categoryId) : undefined;
      const parent = category?.parentId ? categoryById.get(category.parentId) : undefined;
      const account = accountById.get(t.accountId);
      return {
        occurredAt: t.occurredAt,
        type: t.type,
        amount: t.amount,
        currency: account?.currency ?? 'RON',
        account: account?.name ?? '',
        toAccount: t.toAccountId ? (accountById.get(t.toAccountId)?.name ?? null) : null,
        category: parent?.name ?? category?.name ?? null,
        subcategory: parent ? (category?.name ?? null) : null,
        vendor: t.vendorId ? (vendorById.get(t.vendorId) ?? null) : null,
        note: t.note,
        fee: t.fee,
      };
    });
}
