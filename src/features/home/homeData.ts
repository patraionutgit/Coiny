import type { AppDb } from '@/db/types';
import { addDays, datePart, diffDays, nowLocal } from '@/domain/dates';
import { buildInsights } from '@/domain/insights';
import { addMonths, daysLeft, monthRange, type MonthKey } from '@/domain/periods';
import type { View } from '@/domain/transfers';
import { getPrimaryAccount, listAccountsWithBalances } from '@/repositories/accounts';
import { budgetStatusFor } from '@/repositories/budgets';
import { getSettings } from '@/repositories/settings';
import { monthStartOf } from '@/repositories/monthStart';
import { accountPeriodFlows, categoryTotals, kindTotal, periodSummary } from '@/repositories/stats';
import { listTransactions, rowTitle } from '@/repositories/transactions';

/**
 * Everything the Home screen shows for a month, read in one go.
 *
 * The hero and the recent list follow the viewed account (`accountId`, or the primary one
 * when null or no longer available). Transfers are stored once and signed from the viewed
 * account: the ING → savings transfer is −500 on ING and +500 on savings. Budget, top
 * categories and the insight stay about all spending.
 *
 * A month that has not started yet is shown as a forecast: everything already planned for it
 * (installments, a salary dated the 1st). Otherwise nothing dated after today counts here
 * (balance, tiles, budget, top categories, recent):
 * installments or recurring payments already written for later in the month show on
 * Transactions at their date, but Home is about where the money stands now.
 */
export function loadHome(db: AppDb, month: MonthKey, accountId: string | null = null) {
  const settings = getSettings(db);
  const monthStart = monthStartOf(db);
  const primary = getPrimaryAccount(db);
  const accounts = listAccountsWithBalances(db).filter((a) => !a.hidden || a.id === accountId);
  const viewed = accounts.find((a) => a.id === accountId) ?? accounts.find((a) => a.id === primary?.id);
  const onPrimary = !viewed || viewed.id === primary?.id;
  const today = datePart(nowLocal());
  const fullMonth = monthRange(month, monthStart);
  const tomorrow = addDays(today, 1);
  const forecast = fullMonth.start > today;
  const range = forecast
    ? fullMonth
    : { start: fullMonth.start, end: fullMonth.end < tomorrow ? fullMonth.end : tomorrow };
  const previous = monthRange(addMonths(month, -1), monthStart);
  const totals = categoryTotals(db, range, 'expense');
  const expensesTotal = totals.reduce((s, c) => s + c.amount, 0);

  const view: View = onPrimary
    ? { kind: 'overview', perspectiveAccountId: primary?.id ?? '' }
    : { kind: 'account', accountId: viewed.id };
  const summary = periodSummary(db, range, view, settings.includeTransfersInBalance);
  // The primary account's tiles are the month's income / expenses (as on Transactions);
  // another account's tiles are what went into and out of it, transfers included.
  const flows = onPrimary
    ? { moneyIn: summary.income, moneyOut: summary.expenses }
    : accountPeriodFlows(db, range, viewed.id);

  // Spending against income (all accounts), for the "spent of income" card, the
  // categories' share of income and the insights.
  const income = kindTotal(db, range, 'income');
  const days = Math.max(1, diffDays(range.start, range.end));
  const previousToDate = kindTotal(
    db,
    {
      start: previous.start,
      end: addDays(previous.start, days) < previous.end ? addDays(previous.start, days) : previous.end,
    },
    'expense',
  );
  const overview: View = { kind: 'overview', perspectiveAccountId: primary?.id ?? '' };
  const biggest = listTransactions(db, { range, view: overview })
    .filter((t) => t.type === 'expense')
    .sort((a, b) => b.amount - a.amount)[0];
  const previousTotals = categoryTotals(db, previous, 'expense');
  // Still to come ("Mai urmează"): expenses already planned for the rest of this month (not counted yet).
  const upcomingExpenses = forecast ? 0 : kindTotal(db, { start: tomorrow, end: fullMonth.end }, 'expense');

  return {
    name: settings.profileName,
    accounts,
    viewed,
    onPrimary,
    /** The account's running balance (all time, up to now), as on Accounts. */
    balance: viewed?.balance ?? 0,
    /**
     * The month's own result, shown big on Home: income − expenses of the shown month (the
     * same balance as on Transactions); for another account, what came in minus what went out.
     */
    monthBalance: onPrimary ? summary.balance : flows.moneyIn - flows.moneyOut,
    month,
    /** The month has not started: figures are what is already planned for it. */
    forecast,
    flows,
    budget: budgetStatusFor(db, range, null, monthStart),
    /** Expenses as a share of income (the budget is what came in this month). */
    spending: {
      income,
      spent: expensesTotal,
      ratio: income > 0 ? expensesTotal / income : expensesTotal > 0 ? Infinity : 0,
      percent: income > 0 ? Math.round((expensesTotal * 100) / income) : null,
      left: income - expensesTotal,
      /** Expenses dated later this month (0 for a forecast month, already in `spent`). */
      upcoming: upcomingExpenses,
      upcomingRatio: income > 0 ? upcomingExpenses / income : 0,
    },
    daysLeft: daysLeft(fullMonth, today),
    top: totals.slice(0, 3).map((c) => ({
      ...c,
      share: expensesTotal > 0 ? c.amount / expensesTotal : 0,
      /** Share of the month's income, whole percent (null without income). */
      ofIncome: income > 0 ? Math.round((c.amount * 100) / income) : null,
    })),
    insights: forecast
      ? []
      : buildInsights({
          current: totals,
          previous: previousTotals,
          spent: expensesTotal,
          previousToDate,
          income,
          biggest: biggest ? { title: rowTitle(biggest), amount: biggest.amount } : null,
          days,
        }),
    recent: listTransactions(db, { range, view }).slice(0, 4),
  };
}

export type HomeData = ReturnType<typeof loadHome>;
