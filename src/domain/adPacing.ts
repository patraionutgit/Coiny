import type { LocalDate } from './dates';

/** How many transactions the user added, to decide when a full-screen ad may appear. */
export type AdPacing = {
  /** Added by hand since install (recurring and imported ones do not count). */
  added: number;
  /** The day `addedThatDay` refers to. */
  day: LocalDate | null;
  addedThatDay: number;
  /** Last day a full-screen ad was shown. */
  shownOn: LocalDate | null;
};

export const NEW_PACING: AdPacing = { added: 0, day: null, addedThatDay: 0, shownOn: null };

/** A new user's first transactions never bring a full-screen ad. */
export const FREE_TRANSACTIONS = 20;
/** The day's first transaction never does either. */
const FROM_NTH_OF_DAY = 2;

export function countAdded(p: AdPacing, today: LocalDate): AdPacing {
  return {
    ...p,
    added: p.added + 1,
    day: today,
    addedThatDay: p.day === today ? p.addedThatDay + 1 : 1,
  };
}

/** Whether a full-screen ad may be shown now: at most one a day. */
export function isFullScreenAdDue(p: AdPacing, today: LocalDate): boolean {
  return (
    p.added > FREE_TRANSACTIONS && p.day === today && p.addedThatDay >= FROM_NTH_OF_DAY && p.shownOn !== today
  );
}
