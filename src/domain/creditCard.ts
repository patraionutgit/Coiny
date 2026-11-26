import { addDays, daysInMonth, parseLocalDate, toLocalDate, type LocalDate } from './dates';
import { addMonths } from './periods';

/** The given day in a month, clamped to the month length (31 → 30 Nov). */
function dayIn(year: number, month: number, day: number): LocalDate {
  return toLocalDate(year, month, Math.min(day, daysInMonth(year, month)));
}

/** Last statement closing date on or before `today` (statement day 30 → 30 Oct when today is 26 Nov). */
export function lastStatementDate(today: LocalDate, statementDay: number): LocalDate {
  const { year, month } = parseLocalDate(today);
  const thisMonth = dayIn(year, month, statementDay);
  if (thisMonth <= today) return thisMonth;
  const prev = addMonths({ year, month }, -1);
  return dayIn(prev.year, prev.month, statementDay);
}

/** Next payment due date on or after `today` (payment day 1 → 1 Dec when today is 26 Nov). */
export function nextPaymentDate(today: LocalDate, paymentDay: number): LocalDate {
  const { year, month } = parseLocalDate(today);
  const thisMonth = dayIn(year, month, paymentDay);
  if (thisMonth >= today) return thisMonth;
  const next = addMonths({ year, month }, 1);
  return dayIn(next.year, next.month, paymentDay);
}

/** The end of a statement day as a LocalDateTime upper bound ("2026-10-30T23:59"). */
export function endOfDay(date: LocalDate): string {
  return `${date}T23:59`;
}

/** Start of the current billing cycle (the day after the last statement). */
export function cycleStart(today: LocalDate, statementDay: number): LocalDate {
  return addDays(lastStatementDate(today, statementDay), 1);
}
