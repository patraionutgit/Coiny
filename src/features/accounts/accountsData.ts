import type { AccountGroupType } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { amountOwed, creditUsage, goalProgress, netWorth } from '@/domain/balances';
import { endOfDay, lastStatementDate, nextPaymentDate } from '@/domain/creditCard';
import { datePart, nowLocal, type LocalDate } from '@/domain/dates';
import { addDays } from '@/domain/dates';
import { lastMonths, monthOf, monthRange } from '@/domain/periods';
import { accountBalanceOf, listAccountsWithBalances, type AccountWithBalance } from '@/repositories/accounts';

export type AccountCardData = AccountWithBalance & {
  /** Credit cards: owed at the last statement, owed now, usage of the limit, next due date. */
  credit?: { toPay: number; owed: number; usage: number; due: LocalDate | null };
  /** Savings: share of the goal reached (0..1). */
  goal?: number;
};

export type AccountGroupData = {
  key: string;
  name: string;
  type: AccountGroupType;
  total: number;
  accounts: AccountCardData[];
};

/** Accounts screen: net worth (with a 6-month trend), accounts grouped with their totals. */
export function loadAccounts(db: AppDb, showHidden: boolean) {
  const today = datePart(nowLocal());
  const all = listAccountsWithBalances(db);
  const visible = all.filter((a) => showHidden || !a.hidden);

  const groups: AccountGroupData[] = [];
  for (const a of visible) {
    const card: AccountCardData = { ...a };
    if (a.groupType === 'credit_card') {
      const statement = a.statementDay ? lastStatementDate(today, a.statementDay) : null;
      card.credit = {
        owed: amountOwed(a.balance),
        toPay: statement ? amountOwed(accountBalanceOf(db, a.id, endOfDay(statement))) : 0,
        usage: creditUsage(a.balance, a.creditLimit),
        due: a.paymentDay ? nextPaymentDate(today, a.paymentDay) : null,
      };
    }
    if (a.goalAmount) card.goal = goalProgress(a.balance, a.goalAmount);
    let group = groups.find((g) => g.key === a.groupId);
    if (!group)
      groups.push((group = { key: a.groupId, name: a.groupName, type: a.groupType, total: 0, accounts: [] }));
    group.accounts.push(card);
    if (a.includeInTotals) group.total += a.balance;
  }

  // Net worth at the end of each of the last 6 months (the last point is "now").
  const months = lastMonths(monthOf(today), 6);
  const series = months.map((m, i) =>
    i === months.length - 1
      ? netWorth(all.filter((a) => a.includeInTotals).map((a) => a.balance)).net
      : netWorth(
          listAccountsWithBalances(db, endOfDay(addDays(monthRange(m).end, -1)))
            .filter((a) => a.includeInTotals)
            .map((a) => a.balance),
        ).net,
  );
  const first = series[0] ?? 0;
  const last = series[series.length - 1] ?? 0;
  const change = first !== 0 ? ((last - first) * 100) / Math.abs(first) : null;

  return {
    worth: netWorth(all.filter((a) => a.includeInTotals).map((a) => a.balance)),
    series,
    change,
    groups,
    hasHidden: all.some((a) => a.hidden),
  };
}
