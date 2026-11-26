import { and, eq, isNull } from 'drizzle-orm';

import { budgets, type BudgetRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { budgetProgress, type BudgetProgress } from '@/domain/budgets';
import type { Bani } from '@/domain/money';
import type { DateRange } from '@/domain/periods';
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

/** Spending vs. budget for the period; undefined when no budget is set. */
export function budgetStatusFor(
  db: AppDb,
  range: DateRange,
  categoryId: string | null,
): BudgetProgress | undefined {
  const budget = getBudget(db, categoryId);
  if (!budget) return undefined;
  const spent = kindTotal(db, range, 'expense', categoryId ?? undefined);
  return budgetProgress(spent, budget.amount);
}
