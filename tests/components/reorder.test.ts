import { dropIndex, moveItem } from '@/ui/ReorderList';

describe('drag to reorder', () => {
  it('drops by whole rows, clamped to the list', () => {
    expect(dropIndex(0, 64 * 2 + 10, 5)).toBe(2);
    expect(dropIndex(3, -64 * 1.6, 5)).toBe(1);
    expect(dropIndex(1, 9999, 5)).toBe(4);
    expect(dropIndex(1, -9999, 5)).toBe(0);
  });

  it('moves an item to its new place', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
  });
});
