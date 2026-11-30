/**
 * Local calendar dates as plain strings, so no time zone can shift a day:
 * - LocalDate: "YYYY-MM-DD"
 * - LocalDateTime: "YYYY-MM-DDTHH:mm" (the `occurred_at` format)
 * Strings in these formats sort chronologically.
 */

import { t, tList } from '@/i18n';

export type LocalDate = string;
export type LocalDateTime = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalDate(year: number, month: number, day: number): LocalDate {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseLocalDate(date: LocalDate): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) throw new Error(`Invalid local date: ${date}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function datePart(dateTime: LocalDateTime): LocalDate {
  return dateTime.slice(0, 10);
}

export function timePart(dateTime: LocalDateTime): string {
  return dateTime.slice(11, 16);
}

export function combine(date: LocalDate, time: string): LocalDateTime {
  return `${date}T${time.slice(0, 5)}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toUtc(date: LocalDate): Date {
  const { year, month, day } = parseLocalDate(date);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromUtc(d: Date): LocalDate {
  return toLocalDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtc(d);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: LocalDate): number {
  return toUtc(date).getUTCDay();
}

/** Current local date and time from a JS Date (device time zone). */
export function nowLocal(now: Date = new Date()): LocalDateTime {
  return (
    toLocalDate(now.getFullYear(), now.getMonth() + 1, now.getDate()) +
    `T${pad(now.getHours())}:${pad(now.getMinutes())}`
  );
}

export function monthName(month: number): string {
  return tList('date.months')[month - 1] ?? '';
}

export function monthShort(month: number): string {
  return tList('date.monthsShort')[month - 1] ?? '';
}

/** Month title in Romanian, e.g. "Noiembrie 2026". */
export function formatMonthTitle(year: number, month: number): string {
  return `${monthName(month)} ${year}`;
}

/** Day header in Romanian, e.g. "Joi, 26 nov". */
export function formatDayHeader(date: LocalDate): string {
  const { month, day } = parseLocalDate(date);
  return `${tList('date.weekdays')[weekday(date)]}, ${day} ${monthShort(month)}`;
}

/**
 * Today / yesterday / tomorrow (in the UI language) or "24 Nov", relative to `today`
 * (the time is kept for ordering but not shown anywhere).
 */
export function formatRelative(dateTime: LocalDateTime, today: LocalDate): string {
  const date = datePart(dateTime);
  const delta = diffDays(today, date);
  if (delta === 0) return t('date.today');
  if (delta === -1) return t('date.yesterday');
  if (delta === 1) return t('date.tomorrow');
  const { month, day, year } = parseLocalDate(date);
  return year === parseLocalDate(today).year
    ? `${day} ${monthShort(month)}`
    : `${day} ${monthShort(month)} ${year}`;
}
