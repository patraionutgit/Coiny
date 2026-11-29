import { and, eq, isNull } from 'drizzle-orm';

import { budgets, categories, type BudgetRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { budgetProgress, type BudgetProgress } from '@/domain/budgets';
import type { Bani } from '@/domain/money';
import { previousMonthRange, type DateRange, type MonthStart } from '@/domain/periods';
import { newId, nowUtc } from '@/utils/id';

import { kindTotal } from './stats';

const byCategory = (categoryId: string | null) =>
  categoryId ? eq(budgets.categoryId, categoryId) : isNull(budgets.categoryId);

export function getBudget(db: AppDb, categoryId: string | null): BudgetRow | undefined {
  return db
    .select()
    .from(budgets)
    .where(and(byCategory(categoryId), isNull(budgets.deletedAt)))
    .get();
}

/** Creates or updates the monthly budget of a category (null = overall budget). */
export function setBudget(db: AppDb, categoryId: string | null, amount: Bani, rollover = false): string {
  const existing = getBudget(db, categoryId);
  if (existing) {
    db.update(budgets)
      .set({ amount, rollover, updatedAt: nowUtc() })
      .where(eq(budgets.id, existing.id))
      .run();
    return existing.id;
  }
  const id = newId();
  db.insert(budgets).values({ id, categoryId, amount, rollover }).run();
  return id;
}

export function removeBudget(db: AppDb, categoryId: string | null): void {
  db.update(budgets)
    .set({ deletedAt: nowUtc() })
    .where(and(byCategory(categoryId), isNull(budgets.deletedAt)))
    .run();
}

export type BudgetStatusWithCarry = BudgetProgress & {
  /** The budget as set (before any carry). */
  base: Bani;
  /** Unspent amount carried over from the previous month ("Reportează restul"). */
  carried: Bani;
  rollover: boolean;
};

function statusOf(
  db: AppDb,
  budget: BudgetRow,
  range: DateRange,
  monthStart?: MonthStart,
): BudgetStatusWithCarry {
  const categoryId = budget.categoryId ?? undefined;
  let carried = 0;
  if (budget.rollover) {
    // One month back: what was left last month (never negative).
    const spentBefore = kindTotal(db, previousMonthRange(range, monthStart), 'expense', categoryId);
    carried = Math.max(0, budget.amount - spentBefore);
  }
  const spent = kindTotal(db, range, 'expense', categoryId);
  return {
    ...budgetProgress(spent, budget.amount + carried),
    base: budget.amount,
    carried,
    rollover: budget.rollover,
  };
}

/**
 * Spending vs. budget for a budget month; undefined when no budget is set. With rollover, last
 * month's unspent amount is added to this month's budget.
 */
export function budgetStatusFor(
  db: AppDb,
  range: DateRange,
  categoryId: string | null,
  monthStart?: MonthStart,
): BudgetStatusWithCarry | undefined {
  const budget = getBudget(db, categoryId);
  return budget ? statusOf(db, budget, range, monthStart) : undefined;
}

export type CategoryBudget = BudgetStatusWithCarry & {
  categoryId: string;
  name: string;
  emoji: string;
  tint: string;
  color: string;
};

/** Category budgets for the Bugete screen: over budget first, then by share used. */
export function listCategoryBudgets(db: AppDb, range: DateRange, monthStart?: MonthStart): CategoryBudget[] {
  const rows = db
    .select({ budget: budgets, category: categories })
    .from(budgets)
    .innerJoin(categories, eq(budgets.categoryId, categories.id))
    .where(and(isNull(budgets.deletedAt), isNull(categories.deletedAt), eq(categories.archived, false)))
    .all();
  return rows
    .map(({ budget, category }) => ({
      ...statusOf(db, budget, range, monthStart),
      categoryId: category.id,
      name: category.name,
      emoji: category.emoji,
      tint: category.tint,
      color: category.color,
    }))
    .sort((a, b) => b.ratio - a.ratio || a.name.localeCompare(b.name));
}
