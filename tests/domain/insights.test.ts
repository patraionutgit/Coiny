import { biggestChange, buildInsights } from '@/domain/insights';

const c = (categoryId: string, amount: number) => ({ categoryId, name: categoryId, amount });

describe('biggestChange', () => {
  it('picks the largest absolute percent change', () => {
    expect(
      biggestChange([c('food', 24050), c('transport', 5200)], [c('food', 31000), c('transport', 6340)]),
    ).toEqual({
      categoryId: 'food',
      name: 'food',
      percent: 22,
      direction: 'less',
    });
  });

  it('ignores categories under 50 lei last month', () => {
    expect(biggestChange([c('fun', 9000)], [c('fun', 4999)])).toBeNull();
  });

  it('reports increases and full drops', () => {
    expect(biggestChange([c('clothes', 19900)], [c('clothes', 10000)])).toMatchObject({
      percent: 99,
      direction: 'more',
    });
    expect(biggestChange([], [c('rent', 180000)])).toMatchObject({ percent: 100, direction: 'less' });
  });

  it('returns null without history or change', () => {
    expect(biggestChange([c('a', 100)], [])).toBeNull();
    expect(biggestChange([c('a', 6000)], [c('a', 6000)])).toBeNull();
  });
});

describe('buildInsights', () => {
  const c = (categoryId: string, amount: number) => ({ categoryId, name: categoryId, amount });

  it('always gives at least three when there are expenses', () => {
    const list = buildInsights({
      current: [c('Mâncare', 30000)],
      previous: [],
      spent: 30000,
      previousToDate: 0,
      income: 0,
      biggest: { title: 'Lidl', amount: 12000 },
      days: 10,
    });
    expect(list.map((i) => i.kind)).toEqual(['biggest', 'daily']);
    const withIncome = buildInsights({
      current: [c('Mâncare', 30000)],
      previous: [],
      spent: 30000,
      previousToDate: 0,
      income: 100000,
      biggest: { title: 'Lidl', amount: 12000 },
      days: 10,
    });
    expect(withIncome.map((i) => i.kind)).toEqual(['saved', 'biggest', 'daily']);
    expect(withIncome[0]).toEqual({ kind: 'saved', amount: 70000, percent: 70 });
  });

  it('pace, category changes and categories with nothing spent', () => {
    const list = buildInsights({
      current: [c('Mâncare', 20000), c('Haine', 30000)],
      previous: [c('Mâncare', 40000), c('Haine', 10000), c('Vacanțe', 138900)],
      spent: 50000,
      previousToDate: 100000,
      income: 40000,
      biggest: null,
      days: 27,
    });
    expect(list[0]).toEqual({
      kind: 'pace',
      spent: 50000,
      previousToDate: 100000,
      percent: 50,
      direction: 'less',
    });
    expect(list.slice(1, 4)).toEqual([
      { kind: 'category', name: 'Haine', percent: 200, direction: 'more' },
      { kind: 'categoryNone', name: 'Vacanțe', previous: 138900 },
      { kind: 'category', name: 'Mâncare', percent: 50, direction: 'less' },
    ]);
    expect(list[4]).toEqual({ kind: 'overspent', amount: 10000 });
  });
});
