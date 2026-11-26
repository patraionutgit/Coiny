import type { AppDb } from '@/db/types';
import { datePart, nowLocal } from '@/domain/dates';
import { biggestChange } from '@/domain/insights';
import { addMonths, daysLeft, monthRange, type MonthKey } from '@/domain/periods';
import type { View } from '@/domain/transfers';
import { accountBalanceOf, getPrimaryAccount } from '@/repositories/accounts';
import { budgetStatusFor } from '@/repositories/budgets';
import { getSettings } from '@/repositories/settings';
import { categoryTotals, periodSummary } from '@/repositories/stats';
import { listTransactions } from '@/repositories/transactions';

/** Everything Acasă shows for a month, read in one go. */
export function loadHome(db: AppDb, month: MonthKey) {
  const settings = getSettings(db);
  const primary = getPrimaryAccount(db);
  const view: View = { kind: 'overview', perspectiveAccountId: primary?.id ?? '' };
  const range = monthRange(month, settings.monthStartDay);
  const previous = monthRange(addMonths(month, -1), settings.monthStartDay);
  const totals = categoryTotals(db, range, 'expense');
  const expensesTotal = totals.reduce((s, c) => s + c.amount, 0);
  const today = datePart(nowLocal());

  return {
    name: settings.profileName,
    primary,
    balance: primary ? accountBalanceOf(db, primary.id) : 0,
    summary: periodSummary(db, range, view, settings.includeTransfersInSold),
    budget: budgetStatusFor(db, range, null),
    daysLeft: daysLeft(range, today),
    top: totals.slice(0, 3).map((c) => ({ ...c, share: expensesTotal > 0 ? c.amount / expensesTotal : 0 })),
    insight: biggestChange(totals, categoryTotals(db, previous, 'expense')),
    recent: listTransactions(db, { range, view }).slice(0, 4),
  };
}

export type HomeData = ReturnType<typeof loadHome>;
