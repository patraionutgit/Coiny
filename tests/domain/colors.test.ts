import { DISTINCT_COLORS, distinctColors, nearestSlot, tintOf } from '@/domain/colors';

describe('distinct category colours', () => {
  it('keeps the first of two look-alike colours and moves the second', () => {
    // Two yellows (#EAAA08 and #CA8504) and a duplicate orange.
    const result = distinctColors(['#F79009', '#EAAA08', '#CA8504', '#F79009', '#2E90FA']);
    expect(result[0]).toBeNull();
    expect(result[1]).toBeNull();
    expect(result[2]).not.toBeNull();
    expect(result[3]).not.toBeNull();
    expect(result[4]).toBeNull();
    const final = ['#F79009', '#EAAA08', result[2], result[3], '#2E90FA'].map((c) => nearestSlot(c!));
    expect(new Set(final).size).toBe(5);
  });

  it('never repeats, even past the palette', () => {
    const many = Array.from({ length: DISTINCT_COLORS.length + 6 }, () => '#F79009');
    const result = distinctColors(many).map((c, i) => c ?? many[i]!);
    expect(new Set(result.map((c) => c.toUpperCase())).size).toBe(many.length);
  });

  it('pastel tint', () => {
    expect(tintOf('#F79009')).toMatch(/^#[0-9A-F]{6}$/);
    expect(tintOf('#000000')).toBe('#DBDBDB');
  });
});
