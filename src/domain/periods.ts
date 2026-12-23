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

/**
 * Months that start on the day the salary arrives, whatever that day is (26, 31, later the 18th).
 * Built by `salaryMonths` from the salary dates.
 */
export type SalaryMonths = {
  kind: 'salary';
  /** Month index (year * 12 + month - 1) → the salary that starts that month. */
  starts: ReadonlyMap<number, LocalDate>;
  /** Known salaries as [month index, day of month], oldest first (for months without one). */
  known: readonly (readonly [number, number])[];
};

/** How budget months are cut: a fixed start day (1 = calendar months) or the salary days. */
export type MonthStart = number | SalaryMonths;

const indexOf = ({ year, month }: MonthKey) => year * 12 + (month - 1);
const keyOf = (index: number): MonthKey => ({ year: Math.floor(index / 12), month: (index % 12) + 1 });

/**
 * Which month a salary pays for: the month a week after it arrives. A salary on 26–31 January
 * starts Februarie; one on the 18th (or the 1st) starts its own month.
 */
export function salaryMonthOf(date: LocalDate): MonthKey {
  const { year, month } = parseLocalDate(addDays(date, 7));
  return { year, month };
}

/** Salaries closer together than this are one month (the later one is a bonus or a top-up). */
const MIN_SALARY_GAP = 20;

/** Month boundaries from the dates the salary came in (planned ones included). */
export function salaryMonths(dates: readonly LocalDate[]): SalaryMonths {
  const starts = new Map<number, LocalDate>();
  let last: LocalDate | null = null;
  for (const date of [...dates].sort()) {
    const index = indexOf(salaryMonthOf(date));
    // A second income in the same month, or soon after a salary (a bonus), does not start a
    // new month.
    if (starts.has(index) || (last !== null && diffDays(last, date) < MIN_SALARY_GAP)) continue;
    starts.set(index, date);
    last = date;
  }
  const known = [...starts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([index, date]) => [index, parseLocalDate(date).day] as const);
  return { kind: 'salary', starts, known };
}

/** Start of a salary month: its salary, else the usual salary day (the nearest known one). */
function salaryStart(key: MonthKey, months: SalaryMonths): LocalDate {
  const index = indexOf(key);
  const actual = months.starts.get(index);
  if (actual) return actual;
  const before = months.known.filter(([i]) => i < index).pop();
  const day = (before ?? months.known[0])?.[1] ?? 1;
  const own = toLocalDate(key.year, key.month, Math.min(day, daysInMonth(key.year, key.month)));
  if (indexOf(salaryMonthOf(own)) === index) return own;
  // A late-month day (26–31) belongs to the next month: start in the month before.
  const prev = keyOf(index - 1);
  return toLocalDate(prev.year, prev.month, Math.min(day, daysInMonth(prev.year, prev.month)));
}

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
export function monthRange(key: MonthKey, monthStartDay: MonthStart = 1): DateRange {
  const next = shiftMonth(key, 1);
  if (typeof monthStartDay !== 'number') {
    const start = salaryStart(key, monthStartDay);
    const end = salaryStart(next, monthStartDay);
    return { start, end: end > start ? end : addDays(start, 1) };
  }
  return {
    start: toLocalDate(key.year, key.month, startDayIn(key.year, key.month, monthStartDay)),
    end: toLocalDate(next.year, next.month, startDayIn(next.year, next.month, monthStartDay)),
  };
}

/** The budget month before a month range (same start day, or the previous salary month). */
export function previousMonthRange(range: DateRange, monthStart?: MonthStart): DateRange {
  if (monthStart !== undefined && typeof monthStart !== 'number')
    return monthRange(shiftMonth(monthOf(range.start, monthStart), -1), monthStart);
  const { year, month, day } = parseLocalDate(range.start);
  return monthRange(shiftMonth({ year, month }, -1), day);
}

/** Which budget month a date belongs to. */
export function monthOf(date: LocalDate, monthStartDay: MonthStart = 1): MonthKey {
  const { year, month, day } = parseLocalDate(date);
  const key = { year, month };
  if (typeof monthStartDay !== 'number') {
    for (const delta of [0, 1, -1, 2, -2]) {
      const candidate = shiftMonth(key, delta);
      if (inRange(date, monthRange(candidate, monthStartDay))) return candidate;
    }
    return key;
  }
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

/** The kinds of period shown in Stats; 'range' is a custom one. */
export type PeriodKind = 'week' | 'month' | 'year' | 'range';

/** The week or year `delta` steps away from a range (a custom range does not move). */
export function shiftRange(kind: 'week' | 'year' | 'range', range: DateRange, delta: number): DateRange {
  if (kind === 'week') return { start: addDays(range.start, delta * 7), end: addDays(range.end, delta * 7) };
  if (kind === 'year') return yearRange(parseLocalDate(range.start).year + delta);
  return range;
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
