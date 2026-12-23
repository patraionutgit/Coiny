import { countAdded, isFullScreenAdDue, NEW_PACING, type AdPacing } from '@/domain/adPacing';

const add = (p: AdPacing, day: string, times: number) => {
  let result = p;
  for (let i = 0; i < times; i++) result = countAdded(result, day);
  return result;
};

describe('full-screen ad pacing', () => {
  it('never appears for the first 20 transactions', () => {
    const p = add(NEW_PACING, '2026-12-01', 20);
    expect(isFullScreenAdDue(p, '2026-12-01')).toBe(false);
    expect(isFullScreenAdDue(add(p, '2026-12-01', 1), '2026-12-01')).toBe(true);
  });

  it("skips the day's first transaction", () => {
    const p = add(NEW_PACING, '2026-12-01', 30);
    const first = add(p, '2026-12-02', 1);
    expect(isFullScreenAdDue(first, '2026-12-02')).toBe(false);
    expect(isFullScreenAdDue(add(first, '2026-12-02', 1), '2026-12-02')).toBe(true);
  });

  it('appears at most once a day', () => {
    const shown = { ...add(NEW_PACING, '2026-12-02', 30), shownOn: '2026-12-02' };
    expect(isFullScreenAdDue(add(shown, '2026-12-02', 5), '2026-12-02')).toBe(false);
    expect(isFullScreenAdDue(add(shown, '2026-12-03', 2), '2026-12-03')).toBe(true);
  });
});
