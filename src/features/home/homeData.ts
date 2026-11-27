import type { AppDb } from '@/db/types';
import { addDays, datePart, nowLocal } from '@/domain/dates';
import { biggestChange } from '@/domain/insights';
import { addMonths, daysLeft, monthRange, type MonthKey } from '@/domain/periods';
import type { View } from '@/domain/transfers';
import { getPrimaryAccount, listAccountsWithBalances } from '@/repositories/accounts';
import { budgetStatusFor } from '@/repositories/budgets';
import { getSettings } from '@/repositories/settings';
import { accountPeriodFlows, categoryTotals, periodSummary } from '@/repositories/stats';
import { listTransactions } from '@/repositories/transactions';

/**
 * Everything Acasă shows for a month, read in one go.
 *
 * The hero and the recent list follow the viewed account (`accountId`, or the primary one
 * when null or no longer available). Transfers are stored once and signed from the viewed
 * account: the ING → Economii transfer is −500 on ING and +500 on Economii. Budget, top
 * categories and the insight stay about all spending.
 *
 * Nothing dated after today counts here (balance, tiles, budget, top categories, recent):
 * installments or recurring payments already written for later in the month show on
 * Tranzacții at their date, but Acasă is about where the money stands now.
 */
export function loadHome(db: AppDb, month: MonthKey, accountId: string | null = null) {
  const settings = getSettings(db);
  const primary = getPrimaryAccount(db);
  const accounts = listAccountsWithBalances(db).filter((a) => !a.hidden || a.id === accountId);
  const viewed = accounts.find((a) => a.id === accountId) ?? accounts.find((a) => a.id === primary?.id);
  const onPrimary = !viewed || viewed.id === primary?.id;
  const today = datePart(nowLocal());
  const fullMonth = monthRange(month, settings.monthStartDay);
  const tomorrow = addDays(today, 1);
  const range = { start: fullMonth.start, end: fullMonth.end < tomorrow ? fullMonth.end : tomorrow };
  const previous = monthRange(addMonths(month, -1), settings.monthStartDay);
  const totals = categoryTotals(db, range, 'expense');
  const expensesTotal = totals.reduce((s, c) => s + c.amount, 0);

  const view: View = onPrimary
    ? { kind: 'overview', perspectiveAccountId: primary?.id ?? '' }
    : { kind: 'account', accountId: viewed.id };
  const summary = periodSummary(db, range, view, settings.includeTransfersInSold);
  // The primary account's tiles are the month's Venituri / Cheltuieli (as on Tranzacții);
  // another account's tiles are what went into and out of it, transfers included.
  const flows = onPrimary
    ? { moneyIn: summary.income, moneyOut: summary.expenses }
    : accountPeriodFlows(db, range, viewed.id);

  return {
    name: settings.profileName,
    accounts,
    viewed,
    onPrimary,
    /** The account's running balance (all time, up to now), as on Conturi. */
    balance: viewed?.balance ?? 0,
    /**
     * The month's own result, shown big on Acasă: Venituri − Cheltuieli of the shown month (the
     * same "Sold" as on Tranzacții); for another account, what came in minus what went out.
     */
    monthBalance: onPrimary ? summary.balance : flows.moneyIn - flows.moneyOut,
    month,
    flows,
    budget: budgetStatusFor(db, range, null),
    daysLeft: daysLeft(fullMonth, today),
    top: totals.slice(0, 3).map((c) => ({ ...c, share: expensesTotal > 0 ? c.amount / expensesTotal : 0 })),
    insight: biggestChange(totals, categoryTotals(db, previous, 'expense')),
    recent: listTransactions(db, { range, view }).slice(0, 4),
  };
}

export type HomeData = ReturnType<typeof loadHome>;
