import type { Bani } from './money';

export type BudgetStatus = 'ok' | 'warning' | 'over';

export type BudgetProgress = {
  spent: Bani;
  budget: Bani;
  /** spent / budget, not capped. */
  ratio: number;
  /** Whole percent used, rounded half-up (31.2% → 31). */
  percent: number;
  /** budget − spent; negative when over. */
  remaining: Bani;
  status: BudgetStatus;
};

/** < 75% ok (accent/green), 75–100% warning (amber), > 100% over (red). */
export function budgetStatus(ratio: number): BudgetStatus {
  if (ratio > 1) return 'over';
  if (ratio >= 0.75) return 'warning';
  return 'ok';
}

export function budgetProgress(spent: Bani, budget: Bani): BudgetProgress {
  const ratio = budget > 0 ? spent / budget : spent > 0 ? Infinity : 0;
  return {
    spent,
    budget,
    ratio,
    percent: Number.isFinite(ratio) ? Math.round(ratio * 100) : 100,
    remaining: budget - spent,
    status: budgetStatus(ratio),
  };
}

/** Remaining amount per day left, in bani (rounded down). 0 when nothing remains or no days left. */
export function dailyAllowance(remaining: Bani, daysLeft: number): Bani {
  if (remaining <= 0 || daysLeft <= 0) return 0;
  return Math.floor(remaining / daysLeft);
}

/** Next month's budget with optional rollover of the unspent amount (never negative carry). */
export function nextBudget(budget: Bani, spent: Bani, rollover: boolean): Bani {
  return rollover ? budget + Math.max(0, budget - spent) : budget;
}

/**
 * Whole-percent shares that always add up to 100 (largest remainder method).
 * Zero total → all zeros.
 */
export function sharePercents(amounts: readonly Bani[]): number[] {
  const total = amounts.reduce((s, a) => s + a, 0);
  if (total <= 0) return amounts.map(() => 0);
  const exact = amounts.map((a) => (a * 100) / total);
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((s, f) => s + f, 0);
  const order = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    floors[index] = (floors[index] ?? 0) + 1;
    left--;
  }
  return floors;
}

/** Percent change from `previous` to `current`, rounded to whole percent. null when previous is 0. */
export function percentChange(previous: Bani, current: Bani): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) * 100) / previous);
}
