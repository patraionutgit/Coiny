import {
  addDays,
  daysInMonth,
  diffDays,
  parseLocalDate,
  toLocalDate,
  weekday,
  type LocalDate,
} from './dates';

/** A half-open date range [start, end): `end` is the first day after the period. */
export type DateRange = { start: LocalDate; end: LocalDate };

export type MonthKey = { year: number; month: number };

/** The day a month period starts on, clamped to the month length (start day 31 in February → 28/29). */
function startDayIn(year: number, month: number, monthStartDay: number): number {
  return Math.min(monthStartDay, daysInMonth(year, month));
}

function shiftMonth({ year, month }: MonthKey, delta: number): MonthKey {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function addMonths(key: MonthKey, delta: number): MonthKey {
  return shiftMonth(key, delta);
}

/**
 * The budget month named `month` (e.g. Noiembrie). With monthStartDay 15,
 * Noiembrie 2026 = 15 Nov – 14 Dec 2026.
 */
export function monthRange(key: MonthKey, monthStartDay = 1): DateRange {
  const next = shiftMonth(key, 1);
  return {
    start: toLocalDate(key.year, key.month, startDayIn(key.year, key.month, monthStartDay)),
    end: toLocalDate(next.year, next.month, startDayIn(next.year, next.month, monthStartDay)),
  };
}

/** The budget month before a month range (same start day). */
export function previousMonthRange(range: DateRange): DateRange {
  const { year, month, day } = parseLocalDate(range.start);
  return monthRange(shiftMonth({ year, month }, -1), day);
}

/** Which budget month a date belongs to. */
export function monthOf(date: LocalDate, monthStartDay = 1): MonthKey {
  const { year, month, day } = parseLocalDate(date);
  const key = { year, month };
  return day >= startDayIn(year, month, monthStartDay) ? key : shiftMonth(key, -1);
}

/** The week containing `date`; weekStart 1 = Monday (default), 0 = Sunday. */
export function weekRange(date: LocalDate, weekStart = 1): DateRange {
  const offset = (weekday(date) - weekStart + 7) % 7;
  const start = addDays(date, -offset);
  return { start, end: addDays(start, 7) };
}

export function yearRange(year: number): DateRange {
  return { start: toLocalDate(year, 1, 1), end: toLocalDate(year + 1, 1, 1) };
}

export function inRange(date: LocalDate, range: DateRange): boolean {
  return date >= range.start && date < range.end;
}

/** Days left in the period after `today` (today excluded). 0 when today is the last day or later. */
export function daysLeft(range: DateRange, today: LocalDate): number {
  if (today < range.start) return diffDays(range.start, range.end);
  return Math.max(0, diffDays(today, range.end) - 1);
}

/** The last `count` months ending with `key` (oldest first). */
export function lastMonths(key: MonthKey, count: number): MonthKey[] {
  return Array.from({ length: count }, (_, i) => shiftMonth(key, i - count + 1));
}
