import {
  dueOccurrences,
  monthlyEquivalent,
  occurrence,
  upcomingOccurrences,
  type RuleSchedule,
} from '@/domain/recurrence';

const rule = (over: Partial<RuleSchedule>): RuleSchedule => ({
  startDate: '2026-01-31',
  frequency: 'monthly',
  nextRunAt: '2026-02-28',
  installmentsTotal: null,
  endDate: null,
  ...over,
});

describe('occurrence', () => {
  it('monthly keeps the start day, clamped to short months, without drifting', () => {
    const dates = [0, 1, 2, 3].map((n) => occurrence('2026-01-31', 'monthly', n));
    expect(dates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  });

  it('month end, yearly on 29 Feb, weekly and biweekly', () => {
    expect(occurrence('2026-01-15', 'month_end', 1)).toBe('2026-02-28');
    expect(occurrence('2028-02-29', 'yearly', 1)).toBe('2029-02-28');
    expect(occurrence('2028-02-29', 'yearly', 4)).toBe('2032-02-29');
    expect(occurrence('2026-11-27', 'weekly', 1)).toBe('2026-12-04');
    expect(occurrence('2026-11-27', 'biweekly', 2)).toBe('2026-12-25');
    expect(occurrence('2026-12-31', 'daily', 1)).toBe('2027-01-01');
  });

  it('weekdays skip Saturday and Sunday', () => {
    // 2026-11-27 is a Friday.
    expect([1, 2, 3].map((n) => occurrence('2026-11-27', 'weekdays', n))).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });
});

describe('dueOccurrences', () => {
  it('returns every missed date up to today and the next one', () => {
    expect(dueOccurrences(rule({}), '2026-04-30')).toEqual({
      dates: ['2026-02-28', '2026-03-31', '2026-04-30'],
      nextRunAt: '2026-05-31',
    });
    expect(dueOccurrences(rule({}), '2026-02-27')).toEqual({ dates: [], nextRunAt: '2026-02-28' });
  });

  it('stops after the installments (the first one counts)', () => {
    expect(dueOccurrences(rule({ installmentsTotal: 3 }), '2026-12-31')).toEqual({
      dates: ['2026-02-28', '2026-03-31'],
      nextRunAt: null,
    });
  });

  it('respects the end date and finished rules', () => {
    expect(dueOccurrences(rule({ endDate: '2026-03-15' }), '2026-12-31')).toEqual({
      dates: ['2026-02-28'],
      nextRunAt: null,
    });
    expect(dueOccurrences(rule({ nextRunAt: null }), '2026-12-31')).toEqual({ dates: [], nextRunAt: null });
  });
});

describe('upcoming and monthly cost', () => {
  it('lists the next occurrences within the window', () => {
    const weekly = rule({ startDate: '2026-11-27', frequency: 'weekly', nextRunAt: '2026-12-04' });
    expect(upcomingOccurrences(weekly, '2026-12-27')).toEqual([
      '2026-12-04',
      '2026-12-11',
      '2026-12-18',
      '2026-12-25',
    ]);
  });

  it('converts to an average per month', () => {
    expect(monthlyEquivalent(4900, 'monthly')).toBe(4900);
    expect(monthlyEquivalent(12000, 'yearly')).toBe(1000);
    expect(monthlyEquivalent(1000, 'weekly')).toBe(4333);
  });
});
