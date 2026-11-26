import type { Bani } from './money';

/** Per-account sums of non-deleted transactions, as returned by one SQL aggregate. */
export type AccountFlows = {
  incomes: Bani;
  expenses: Bani;
  transfersOut: Bani;
  fees: Bani;
  transfersIn: Bani;
};

export const NO_FLOWS: AccountFlows = { incomes: 0, expenses: 0, transfersOut: 0, fees: 0, transfersIn: 0 };

/** balance = initial + incomes − expenses − transfers out − fees + transfers in */
export function accountBalance(initialBalance: Bani, flows: AccountFlows = NO_FLOWS): Bani {
  return (
    initialBalance + flows.incomes - flows.expenses - flows.transfersOut - flows.fees + flows.transfersIn
  );
}

export type NetWorth = { assets: Bani; liabilities: Bani; net: Bani };

/** Active = Σ positive balances; Datorii = Σ |negative balances|; Patrimoniu net = Σ balances. */
export function netWorth(balances: readonly Bani[]): NetWorth {
  let assets = 0;
  let liabilities = 0;
  for (const b of balances) {
    if (b >= 0) assets += b;
    else liabilities -= b;
  }
  return { assets, liabilities, net: assets - liabilities };
}

/** Credit card: amount owed (positive) from a balance that is negative when money is owed. */
export function amountOwed(balance: Bani): Bani {
  return balance < 0 ? -balance : 0;
}

/** Share of the credit limit in use, 0..1 (can exceed 1 when over the limit). */
export function creditUsage(balance: Bani, limit: Bani | null | undefined): number {
  if (!limit || limit <= 0) return 0;
  return amountOwed(balance) / limit;
}

/** Savings goal progress, 0..1 (capped at 1). */
export function goalProgress(balance: Bani, goal: Bani | null | undefined): number {
  if (!goal || goal <= 0) return 0;
  return Math.min(1, Math.max(0, balance / goal));
}
