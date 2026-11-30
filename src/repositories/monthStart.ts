import { and, eq, isNull, or } from 'drizzle-orm';

import { categories, transactions } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { datePart } from '@/domain/dates';
import { salaryMonths, type MonthStart } from '@/domain/periods';

import { getSettings } from './settings';

/**
 * The income category whose transactions start a month: the one chosen in Settings, else the
 * default income category for the salary (named in Romanian or English).
 */
export function salaryCategoryId(db: AppDb): string | null {
  const chosen = getSettings(db).salaryCategoryId;
  const all = db
    .select()
    .from(categories)
    .where(and(eq(categories.kind, 'income'), isNull(categories.deletedAt)))
    .all();
  if (chosen && all.some((c) => c.id === chosen)) return chosen;
  return (
    // The default salary category is named in Romanian or English depending on the language.
    all.find((c) => !c.parentId && /^salar(i|y)/.test(c.name.trim().toLowerCase()))?.id ?? null
  );
}

/** Dates the salary came in (or is planned to), subcategories included. */
export function salaryDates(db: AppDb, categoryId: string): string[] {
  const children = db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.parentId, categoryId))
    .all()
    .map((c) => c.id);
  return db
    .select({ at: transactions.occurredAt })
    .from(transactions)
    .where(
      and(
        isNull(transactions.deletedAt),
        eq(transactions.type, 'income'),
        or(eq(transactions.categoryId, categoryId), ...children.map((id) => eq(transactions.categoryId, id))),
      ),
    )
    .all()
    .map((r) => datePart(r.at));
}

/**
 * How months are cut: from the salary days when the "month starts on salary day" setting is on
 * (and a salary category exists), else from the fixed start day.
 */
export function monthStartOf(db: AppDb): MonthStart {
  const settings = getSettings(db);
  if (settings.monthStartMode !== 'salary') return settings.monthStartDay;
  const categoryId = salaryCategoryId(db);
  if (!categoryId) return settings.monthStartDay;
  return salaryMonths(salaryDates(db, categoryId));
}
