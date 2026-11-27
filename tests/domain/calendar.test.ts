import { calendarWeeks, compactLei, dayTotals } from '@/domain/calendar';
import { monthRange } from '@/domain/periods';

describe('calendarWeeks', () => {
  it('November 2026 starts on a Sunday: six leading blanks when weeks start on Monday', () => {
    const weeks = calendarWeeks(monthRange({ year: 2026, month: 11 }), 1);
    expect(weeks[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
    expect(weeks.at(-1)).toEqual(['2026-11-30', null, null, null, null, null, null]);
  });

  it('weeks starting on Sunday', () => {
    const weeks = calendarWeeks(monthRange({ year: 2026, month: 11 }), 0);
    expect(weeks[0]?.[0]).toBe('2026-11-01');
    expect(weeks).toHaveLength(5);
  });

  it('a budget month from the 15th', () => {
    const weeks = calendarWeeks(monthRange({ year: 2026, month: 11 }, 15), 1);
    const days = weeks.flat().filter(Boolean);
    expect(days[0]).toBe('2026-11-15');
    expect(days.at(-1)).toBe('2026-12-14');
  });
});

describe('dayTotals', () => {
  it('adds income and expenses per day, ignoring transfers', () => {
    const totals = dayTotals([
      { type: 'expense', amount: 4550, occurredAt: '2026-11-26T19:00' },
      { type: 'expense', amount: 1800, occurredAt: '2026-11-26T08:40' },
      { type: 'income', amount: 10000, occurredAt: '2026-11-26T09:00' },
      { type: 'transfer', amount: 50000, occurredAt: '2026-11-26T10:00' },
    ]);
    expect(totals.get('2026-11-26')).toEqual({ income: 10000, expenses: 6350 });
    expect(totals.size).toBe(1);
  });
});

describe('compactLei', () => {
  it('keeps cells short', () => {
    expect(compactLei(6350)).toBe('64');
    expect(compactLei(124550)).toBe('1,2k');
    expect(compactLei(200000)).toBe('2k');
    expect(compactLei(3520000)).toBe('35k');
  });
});
