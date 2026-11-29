import { and, eq, gte, isNull, lt, sql } from 'drizzle-orm';

import { categories, transactions, type CategoryKind } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { sharePercents } from '@/domain/budgets';
import type { Bani } from '@/domain/money';
import { monthRange, type DateRange, type MonthKey, type MonthStart } from '@/domain/periods';
import type { Summary, View } from '@/domain/transfers';

const live = isNull(transactions.deletedAt);
const inRange = (range: DateRange) =>
  and(gte(transactions.occurredAt, range.start), lt(transactions.occurredAt, range.end));

function viewAccountId(view: View): string {
  return view.kind === 'overview' ? view.perspectiveAccountId : view.accountId;
}

/**
 * Money into and out of one account over a period: incomes and transfers in, versus
 * expenses, transfers out and their fees.
 */
export function accountPeriodFlows(
  db: AppDb,
  range: DateRange,
  accountId: string,
): { moneyIn: Bani; moneyOut: Bani } {
  return (
    db
      .select({
        moneyIn: sql<number>`coalesce(sum(case
          when ${transactions.type} = 'income' and ${transactions.accountId} = ${accountId} then ${transactions.amount}
          when ${transactions.type} = 'transfer' and ${transactions.toAccountId} = ${accountId} then ${transactions.amount}
        end), 0)`,
        moneyOut: sql<number>`coalesce(sum(case
          when ${transactions.type} = 'expense' and ${transactions.accountId} = ${accountId} then ${transactions.amount}
          when ${transactions.type} = 'transfer' and ${transactions.accountId} = ${accountId}
            then ${transactions.amount} + ${transactions.fee}
        end), 0)`,
      })
      .from(transactions)
      .where(and(live, inRange(range)))
      .get() ?? { moneyIn: 0, moneyOut: 0 }
  );
}

/** Venituri / Cheltuieli / Sold for a period, computed in SQL. */
export function periodSummary(db: AppDb, range: DateRange, view: View, includeTransfers = true): Summary {
  const accountId = viewAccountId(view);
  const ownAccount = view.kind === 'account' ? sql`${transactions.accountId} = ${accountId}` : sql`1`;
  const row = db
    .select({
      income: sql<number>`coalesce(sum(case when ${transactions.type} = 'income' and ${ownAccount} then ${transactions.amount} end), 0)`,
      expenses: sql<number>`coalesce(sum(case when ${transactions.type} = 'expense' and ${ownAccount} then ${transactions.amount} end), 0)`,
      transfersNet: sql<number>`coalesce(sum(case when ${transactions.type} = 'transfer' then
        case when ${transactions.accountId} = ${accountId} then -(${transactions.amount} + ${transactions.fee})
             when ${transactions.toAccountId} = ${accountId} then ${transactions.amount}
             else 0 end end), 0)`,
    })
    .from(transactions)
    .where(and(live, inRange(range)))
    .get() ?? { income: 0, expenses: 0, transfersNet: 0 };
  return {
    ...row,
    balance: row.income - row.expenses + (includeTransfers ? row.transfersNet : 0),
  };
}

export type CategoryTotal = {
  categoryId: string;
  name: string;
  emoji: string;
  tint: string;
  color: string;
  amount: Bani;
  count: number;
  percent: number;
};

/** Totals per top-level category (subcategories roll up), largest first, with percentages summing to 100. */
export function categoryTotals(
  db: AppDb,
  range: DateRange,
  kind: CategoryKind,
  accountId?: string,
): CategoryTotal[] {
  const topId = sql<string>`coalesce(${categories.parentId}, ${categories.id})`;
  const rows = db
    .select({
      categoryId: topId,
      amount: sql<number>`sum(${transactions.amount})`,
      count: sql<number>`count(*)`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        live,
        inRange(range),
        eq(transactions.type, kind),
        accountId ? eq(transactions.accountId, accountId) : undefined,
      ),
    )
    .groupBy(topId)
    .all();

  const info = new Map(
    db
      .select()
      .from(categories)
      .where(eq(categories.kind, kind))
      .all()
      .map((c) => [c.id, c]),
  );
  const sorted = rows
    .map((r) => ({ ...r, cat: info.get(r.categoryId) }))
    .filter((r) => r.cat)
    .sort((a, b) => b.amount - a.amount || (a.cat?.sortOrder ?? 0) - (b.cat?.sortOrder ?? 0));
  const percents = sharePercents(sorted.map((r) => r.amount));
  return sorted.map((r, i) => ({
    categoryId: r.categoryId,
    name: r.cat?.name ?? '',
    emoji: r.cat?.emoji ?? '',
    tint: r.cat?.tint ?? '#F2F4F7',
    color: r.cat?.color ?? '#98A2B3',
    amount: r.amount,
    count: r.count,
    percent: percents[i] ?? 0,
  }));
}

/** Total of one kind (optionally one top-level category incl. subcategories) in a range. */
export function kindTotal(db: AppDb, range: DateRange, kind: CategoryKind, categoryId?: string): Bani {
  const row = db
    .select({ total: sql<number>`coalesce(sum(${transactions.amount}), 0)` })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        live,
        inRange(range),
        eq(transactions.type, kind),
        categoryId
          ? sql`(${transactions.categoryId} = ${categoryId} or ${categories.parentId} = ${categoryId})`
          : undefined,
      ),
    )
    .get();
  return row?.total ?? 0;
}

/** Per-month totals for the given months (e.g. the 8-month trend or the 6 mini bars). */
export function monthlyTotals(
  db: AppDb,
  months: readonly MonthKey[],
  kind: CategoryKind,
  monthStartDay: MonthStart = 1,
  categoryId?: string,
): { month: MonthKey; total: Bani }[] {
  return months.map((month) => ({
    month,
    total: kindTotal(db, monthRange(month, monthStartDay), kind, categoryId),
  }));
}

/** Subcategory split of a top-level category in a range (the parent itself appears as its own row). */
export function subcategoryTotals(db: AppDb, range: DateRange, parentId: string) {
  return db
    .select({
      categoryId: categories.id,
      name: categories.name,
      amount: sql<number>`sum(${transactions.amount})`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        live,
        inRange(range),
        sql`(${categories.id} = ${parentId} or ${categories.parentId} = ${parentId})`,
      ),
    )
    .groupBy(categories.id)
    .orderBy(sql`sum(${transactions.amount}) desc`)
    .all();
}
