import type { Bani } from './money';

export type CategoryAmount = { categoryId: string; name: string; amount: Bani };

export type Insight = { categoryId: string; name: string; percent: number; direction: 'less' | 'more' };

/** Categories need at least this much spending last month to be compared (50 lei). */
export const INSIGHT_MIN_PREVIOUS: Bani = 5000;

/**
 * The category whose spending changed the most (largest absolute %) versus last month,
 * among categories with ≥ 50 lei last month. null when there is nothing to say.
 */
export function biggestChange(
  current: readonly CategoryAmount[],
  previous: readonly CategoryAmount[],
): Insight | null {
  const now = new Map(current.map((c) => [c.categoryId, c.amount]));
  let best: Insight | null = null;
  let bestAbs = 0;
  for (const prev of previous) {
    if (prev.amount < INSIGHT_MIN_PREVIOUS) continue;
    const cur = now.get(prev.categoryId) ?? 0;
    const percent = Math.round(((cur - prev.amount) * 100) / prev.amount);
    if (percent === 0 || Math.abs(percent) <= bestAbs) continue;
    bestAbs = Math.abs(percent);
    best = {
      categoryId: prev.categoryId,
      name: prev.name,
      percent: Math.abs(percent),
      direction: percent < 0 ? 'less' : 'more',
    };
  }
  return best;
}
