/**
 * Recurring transactions: when each occurrence falls.
 *
 * Occurrence 0 is the start date (the first transaction, saved by the user). Monthly and
 * yearly dates are computed from the start, never from the previous occurrence, so a rule
 * starting on the 31st lands on 31 Jan, 28 Feb, 31 Mar (it does not drift to the 28th).
 */
import { addDays, daysInMonth, parseLocalDate, toLocalDate, weekday, type LocalDate } from './dates';
import type { Bani } from './money';

export const FREQUENCIES = [
  'daily',
  'weekdays',
  'weekly',
  'biweekly',
  'monthly',
  'month_end',
  'yearly',
] as const;
export type Frequency = (typeof FREQUENCIES)[number];

const isWeekday = (date: LocalDate) => {
  const d = weekday(date);
  return d !== 0 && d !== 6;
};

function addMonthsClamped(start: LocalDate, months: number, toMonthEnd: boolean): LocalDate {
  const { year, month, day } = parseLocalDate(start);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  const last = daysInMonth(y, m);
  return toLocalDate(y, m, toMonthEnd ? last : Math.min(day, last));
}

/** The n-th occurrence (n ≥ 0) of a rule starting on `start`. */
export function occurrence(start: LocalDate, frequency: Frequency, n: number): LocalDate {
  switch (frequency) {
    case 'daily':
      return addDays(start, n);
    case 'weekly':
      return addDays(start, 7 * n);
    case 'biweekly':
      return addDays(start, 14 * n);
    case 'monthly':
      return addMonthsClamped(start, n, false);
    case 'month_end':
      return n === 0 ? start : addMonthsClamped(start, n, true);
    case 'yearly':
      return addMonthsClamped(start, 12 * n, false);
    case 'weekdays': {
      let date = start;
      for (let i = 0; i < n; i++) {
        do date = addDays(date, 1);
        while (!isWeekday(date));
      }
      return date;
    }
  }
}

export type RuleSchedule = {
  startDate: LocalDate;
  frequency: Frequency;
  /** Next occurrence not created yet (null = finished). */
  nextRunAt: LocalDate | null;
  /** Total number of occurrences, the first included (e.g. 6 installments); null = no limit. */
  installmentsTotal: number | null;
  /** Last allowed date, inclusive; null = no end. */
  endDate: LocalDate | null;
};

/** Index of `date` among the rule's occurrences (the first index whose date is ≥ `date`). */
export function occurrenceIndex(
  rule: Pick<RuleSchedule, 'startDate' | 'frequency'>,
  date: LocalDate,
): number {
  let n = 0;
  while (occurrence(rule.startDate, rule.frequency, n) < date) n++;
  return n;
}

function allowed(rule: RuleSchedule, n: number, date: LocalDate): boolean {
  if (rule.installmentsTotal !== null && n >= rule.installmentsTotal) return false;
  if (rule.endDate !== null && date > rule.endDate) return false;
  return true;
}

/**
 * Occurrences due up to `today` (inclusive) that still need a transaction, and the rule's
 * next run date afterwards (null once installments or the end date are used up).
 */
export function dueOccurrences(
  rule: RuleSchedule,
  today: LocalDate,
): { dates: LocalDate[]; nextRunAt: LocalDate | null } {
  if (rule.nextRunAt === null) return { dates: [], nextRunAt: null };
  const dates: LocalDate[] = [];
  let n = occurrenceIndex(rule, rule.nextRunAt);
  let date = occurrence(rule.startDate, rule.frequency, n);
  while (date <= today && allowed(rule, n, date)) {
    dates.push(date);
    n++;
    date = occurrence(rule.startDate, rule.frequency, n);
  }
  return { dates, nextRunAt: allowed(rule, n, date) ? date : null };
}

/** Occurrences from the rule's next run date up to `until` (inclusive), for the upcoming list. */
export function upcomingOccurrences(rule: RuleSchedule, until: LocalDate, limit = 10): LocalDate[] {
  if (rule.nextRunAt === null) return [];
  const result: LocalDate[] = [];
  let n = occurrenceIndex(rule, rule.nextRunAt);
  let date = occurrence(rule.startDate, rule.frequency, n);
  while (date <= until && allowed(rule, n, date) && result.length < limit) {
    result.push(date);
    n++;
    date = occurrence(rule.startDate, rule.frequency, n);
  }
  return result;
}

const PER_YEAR: Record<Frequency, number> = {
  daily: 365,
  weekdays: 261,
  weekly: 52,
  biweekly: 26,
  monthly: 12,
  month_end: 12,
  yearly: 1,
};

/** Average cost per month of a recurring amount (monthly 49 lei → 49 lei; yearly 120 lei → 10 lei). */
export function monthlyEquivalent(amount: Bani, frequency: Frequency): Bani {
  return Math.round((amount * PER_YEAR[frequency]) / 12);
}
