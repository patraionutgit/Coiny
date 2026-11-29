import { monthOf, monthRange, previousMonthRange, salaryMonths } from '@/domain/periods';

// Salary on 29 Dec, 26 Jan... then the change: nothing on 31 Jan, next salary on 18 Feb.
const months = salaryMonths(['2026-12-29', '2027-02-18', '2027-03-18', '2026-11-30', '2026-10-26']);

describe('months that start on the salary day', () => {
  it('a salary in the last week of a month starts the next month', () => {
    expect(monthRange({ year: 2026, month: 12 }, months)).toEqual({ start: '2026-11-30', end: '2026-12-29' });
    expect(monthRange({ year: 2026, month: 11 }, months)).toEqual({ start: '2026-10-26', end: '2026-11-30' });
  });

  it('the move to the 18th: Ianuarie runs until the first salary on the 18th', () => {
    expect(monthRange({ year: 2027, month: 1 }, months)).toEqual({ start: '2026-12-29', end: '2027-02-18' });
    expect(monthRange({ year: 2027, month: 2 }, months)).toEqual({ start: '2027-02-18', end: '2027-03-18' });
  });

  it('months after the last salary use the usual salary day', () => {
    expect(monthRange({ year: 2027, month: 4 }, months)).toEqual({ start: '2027-04-18', end: '2027-05-18' });
  });

  it('a date belongs to the salary month it falls in', () => {
    expect(monthOf('2026-12-29', months)).toEqual({ year: 2027, month: 1 });
    expect(monthOf('2027-02-10', months)).toEqual({ year: 2027, month: 1 });
    expect(monthOf('2027-02-18', months)).toEqual({ year: 2027, month: 2 });
    expect(monthOf('2026-12-28', months)).toEqual({ year: 2026, month: 12 });
  });

  it('a bonus in the same month does not start a new month', () => {
    const withBonus = salaryMonths(['2027-02-18', '2027-02-25', '2027-03-18']);
    expect(monthRange({ year: 2027, month: 2 }, withBonus)).toEqual({
      start: '2027-02-18',
      end: '2027-03-18',
    });
  });

  it('the previous month of a salary month', () => {
    expect(previousMonthRange({ start: '2027-02-18', end: '2027-03-18' }, months)).toEqual({
      start: '2026-12-29',
      end: '2027-02-18',
    });
  });

  it('without salaries it is the calendar month', () => {
    expect(monthRange({ year: 2027, month: 2 }, salaryMonths([]))).toEqual({
      start: '2027-02-01',
      end: '2027-03-01',
    });
  });
});
