import {
  addDays,
  diffDays,
  formatDayHeader,
  formatMonthTitle,
  formatRelative,
  nowLocal,
  timePart,
} from '@/domain/dates';
import {
  addMonths,
  daysLeft,
  inRange,
  lastMonths,
  monthOf,
  monthRange,
  shiftRange,
  weekRange,
  yearRange,
} from '@/domain/periods';

describe('dates', () => {
  it('formats day headers and month titles in Romanian', () => {
    expect(formatDayHeader('2026-11-26')).toBe('Joi, 26 nov');
    expect(formatDayHeader('2026-11-25')).toBe('Miercuri, 25 nov');
    expect(formatDayHeader('2026-11-24')).toBe('Marți, 24 nov');
    expect(formatMonthTitle(2026, 11)).toBe('Noiembrie 2026');
  });

  it('formats relative dates', () => {
    expect(formatRelative('2026-11-26T19:00', '2026-11-26')).toBe('Azi');
    expect(formatRelative('2026-11-25T20:15', '2026-11-26')).toBe('Ieri');
    expect(formatRelative('2026-11-27T09:00', '2026-11-26')).toBe('Mâine');
    expect(formatRelative('2026-11-24T18:10', '2026-11-26')).toBe('24 nov');
    expect(formatRelative('2025-12-24T18:10', '2026-11-26')).toBe('24 dec 2025');
  });

  it('adds and diffs days across months and years', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(diffDays('2026-11-26', '2026-12-01')).toBe(5);
  });

  it('reads local time from a Date', () => {
    const local = nowLocal(new Date(2026, 10, 26, 19, 5));
    expect(local).toBe('2026-11-26T19:05');
    expect(timePart(local)).toBe('19:05');
  });
});

describe('periods', () => {
  it('month range with start day 1', () => {
    expect(monthRange({ year: 2026, month: 11 })).toEqual({ start: '2026-11-01', end: '2026-12-01' });
    expect(monthRange({ year: 2026, month: 12 })).toEqual({ start: '2026-12-01', end: '2027-01-01' });
  });

  it('month range with start day 15', () => {
    expect(monthRange({ year: 2026, month: 11 }, 15)).toEqual({ start: '2026-11-15', end: '2026-12-15' });
    expect(monthOf('2026-11-14', 15)).toEqual({ year: 2026, month: 10 });
    expect(monthOf('2026-11-15', 15)).toEqual({ year: 2026, month: 11 });
    expect(monthOf('2026-01-10', 15)).toEqual({ year: 2025, month: 12 });
  });

  it('clamps start day 31 to short months', () => {
    expect(monthRange({ year: 2026, month: 2 }, 31)).toEqual({ start: '2026-02-28', end: '2026-03-31' });
  });

  it('weeks start on Monday by default', () => {
    expect(weekRange('2026-11-26')).toEqual({ start: '2026-11-23', end: '2026-11-30' });
    expect(weekRange('2026-11-29')).toEqual({ start: '2026-11-23', end: '2026-11-30' });
    expect(weekRange('2026-11-26', 0)).toEqual({ start: '2026-11-22', end: '2026-11-29' });
  });

  it('year range and membership', () => {
    const range = yearRange(2026);
    expect(inRange('2026-12-31', range)).toBe(true);
    expect(inRange('2027-01-01', range)).toBe(false);
  });

  it('days left exclude today', () => {
    const nov = monthRange({ year: 2026, month: 11 });
    expect(daysLeft(nov, '2026-11-26')).toBe(4);
    expect(daysLeft(nov, '2026-11-30')).toBe(0);
    expect(daysLeft(nov, '2026-10-20')).toBe(30);
  });

  it('shifts and lists months', () => {
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(lastMonths({ year: 2026, month: 2 }, 3)).toEqual([
      { year: 2025, month: 12 },
      { year: 2026, month: 1 },
      { year: 2026, month: 2 },
    ]);
  });
});

describe('shiftRange', () => {
  it('moves a week or a year; a custom range stays', () => {
    const week = weekRange('2026-12-30');
    expect(shiftRange('week', week, 1)).toEqual(weekRange('2027-01-06'));
    expect(shiftRange('year', yearRange(2026), -1)).toEqual(yearRange(2025));
    expect(shiftRange('range', week, 1)).toEqual(week);
  });
});
