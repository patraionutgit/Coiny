/** Month grid and per-day totals for the Calendar view of Transactions. */
import { addDays, datePart, diffDays, weekday, type LocalDate, type LocalDateTime } from './dates';
import type { Bani } from './money';
import type { DateRange } from './periods';
import type { TransactionType } from './transfers';

/**
 * Weeks (rows of 7) covering the budget month; days outside it are null.
 * `weekStart` 1 = Monday (default), 0 = Sunday.
 */
export function calendarWeeks(range: DateRange, weekStart = 1): (LocalDate | null)[][] {
  const days = diffDays(range.start, range.end);
  const lead = (weekday(range.start) - weekStart + 7) % 7;
  const cells: (LocalDate | null)[] = Array.from({ length: lead }, () => null);
  for (let i = 0; i < days; i++) cells.push(addDays(range.start, i));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (LocalDate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export type DayTotal = { income: Bani; expenses: Bani };

/** Income and expenses per day (transfers move money between own accounts: not counted). */
export function dayTotals(
  items: readonly { type: TransactionType; amount: Bani; occurredAt: LocalDateTime }[],
): Map<LocalDate, DayTotal> {
  const totals = new Map<LocalDate, DayTotal>();
  for (const item of items) {
    if (item.type === 'transfer') continue;
    const date = datePart(item.occurredAt);
    const day = totals.get(date) ?? { income: 0, expenses: 0 };
    if (item.type === 'income') day.income += item.amount;
    else day.expenses += item.amount;
    totals.set(date, day);
  }
  return totals;
}

/** Compact amount for a calendar cell: 63 lei → "63", 1.245 lei → "1,2k", 35.200 → "35k". */
export function compactLei(amount: Bani): string {
  const lei = Math.round(amount / 100);
  if (lei < 1000) return String(lei);
  const k = lei / 1000;
  return k < 10 ? `${k.toFixed(1).replace('.', ',').replace(/,0$/, '')}k` : `${Math.round(k)}k`;
}
