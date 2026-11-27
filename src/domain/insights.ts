import type { Bani } from './money';

export type CategoryAmount = { categoryId: string; name: string; amount: Bani };

export type Insight = { categoryId: string; name: string; percent: number; direction: 'less' | 'more' };

/** Categories need at least this much spending last month to be compared (50 lei). */
export const INSIGHT_MIN_PREVIOUS: Bani = 5000;

/** Changes per category versus last month, largest first (≥ 50 lei last month, ≠ 0%). */
export function categoryChanges(
  current: readonly CategoryAmount[],
  previous: readonly CategoryAmount[],
): Insight[] {
  const now = new Map(current.map((c) => [c.categoryId, c.amount]));
  const changes: Insight[] = [];
  for (const prev of previous) {
    if (prev.amount < INSIGHT_MIN_PREVIOUS) continue;
    const cur = now.get(prev.categoryId) ?? 0;
    const percent = Math.round(((cur - prev.amount) * 100) / prev.amount);
    if (percent === 0) continue;
    changes.push({
      categoryId: prev.categoryId,
      name: prev.name,
      percent: Math.abs(percent),
      direction: percent < 0 ? 'less' : 'more',
    });
  }
  return changes.sort((a, b) => b.percent - a.percent);
}

/**
 * The category whose spending changed the most (largest absolute %) versus last month,
 * among categories with ≥ 50 lei last month. null when there is nothing to say.
 */
export function biggestChange(
  current: readonly CategoryAmount[],
  previous: readonly CategoryAmount[],
): Insight | null {
  return categoryChanges(current, previous)[0] ?? null;
}

/** One card of the Acasă insights carousel; the UI turns it into a sentence. */
export type HomeInsight =
  | { kind: 'pace'; spent: Bani; previousToDate: Bani; percent: number; direction: 'less' | 'more' }
  | { kind: 'category'; name: string; percent: number; direction: 'less' | 'more' }
  | { kind: 'categoryNone'; name: string; previous: Bani }
  | { kind: 'saved'; percent: number; amount: Bani }
  | { kind: 'overspent'; amount: Bani }
  | { kind: 'biggest'; title: string; amount: Bani }
  | { kind: 'daily'; perDay: Bani; days: number };

export type InsightInput = {
  current: readonly CategoryAmount[];
  previous: readonly CategoryAmount[];
  /** Spent so far this month and, last month, up to the same day. */
  spent: Bani;
  previousToDate: Bani;
  income: Bani;
  biggest: { title: string; amount: Bani } | null;
  /** Days of the month so far (≥ 1). */
  days: number;
};

/**
 * Insights for the shown month, most interesting first: spending pace versus last month,
 * the biggest category changes, what is left of the income, the largest expense and the daily
 * average. With any expense there are always at least three.
 */
export function buildInsights(input: InsightInput): HomeInsight[] {
  const out: HomeInsight[] = [];
  if (input.previousToDate >= INSIGHT_MIN_PREVIOUS && input.spent > 0) {
    const percent = Math.round(((input.spent - input.previousToDate) * 100) / input.previousToDate);
    if (percent !== 0)
      out.push({
        kind: 'pace',
        spent: input.spent,
        previousToDate: input.previousToDate,
        percent: Math.abs(percent),
        direction: percent < 0 ? 'less' : 'more',
      });
  }
  const previousById = new Map(input.previous.map((c) => [c.categoryId, c.amount]));
  for (const change of categoryChanges(input.current, input.previous).slice(0, 3)) {
    if (change.direction === 'less' && change.percent === 100) {
      out.push({
        kind: 'categoryNone',
        name: change.name,
        previous: previousById.get(change.categoryId) ?? 0,
      });
    } else
      out.push({ kind: 'category', name: change.name, percent: change.percent, direction: change.direction });
  }
  if (input.income > 0) {
    const left = input.income - input.spent;
    if (left >= 0)
      out.push({ kind: 'saved', amount: left, percent: Math.round((left * 100) / input.income) });
    else out.push({ kind: 'overspent', amount: -left });
  }
  if (input.biggest) out.push({ kind: 'biggest', ...input.biggest });
  if (input.spent > 0)
    out.push({ kind: 'daily', perDay: Math.round(input.spent / Math.max(1, input.days)), days: input.days });
  return out;
}
