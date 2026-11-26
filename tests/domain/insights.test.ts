import { biggestChange } from '@/domain/insights';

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
