import { cycleStart, endOfDay, lastStatementDate, nextPaymentDate } from '@/domain/creditCard';

describe('credit card dates', () => {
  it('last statement date', () => {
    expect(lastStatementDate('2026-11-26', 30)).toBe('2026-10-30');
    expect(lastStatementDate('2026-11-30', 30)).toBe('2026-11-30');
    expect(lastStatementDate('2026-03-05', 31)).toBe('2026-02-28');
    expect(lastStatementDate('2026-01-10', 15)).toBe('2025-12-15');
  });

  it('next payment date', () => {
    expect(nextPaymentDate('2026-11-26', 1)).toBe('2026-12-01');
    expect(nextPaymentDate('2026-12-01', 1)).toBe('2026-12-01');
    expect(nextPaymentDate('2026-01-31', 30)).toBe('2026-02-28');
  });

  it('cycle start and end of day', () => {
    expect(cycleStart('2026-11-26', 30)).toBe('2026-10-31');
    expect(endOfDay('2026-10-30')).toBe('2026-10-30T23:59');
  });
});
