import { create } from 'zustand';

import { NO_FILTER, type TxnFilter } from '@/domain/search';

export type TxnSegment = 'list' | 'calendar' | 'monthly';

/**
 * Search text, filters and view (list / calendar / monthly) of Transactions. Shared so other
 * screens can open it in a given state (Home: "see all" → list; tap income → only incomes).
 */
export const useTxnFilter = create<{
  filter: TxnFilter;
  setFilter: (filter: TxnFilter) => void;
  segment: TxnSegment;
  setSegment: (segment: TxnSegment) => void;
  /** Opens Transactions as a list with the given filter (none by default). */
  openList: (filter?: TxnFilter) => void;
}>((set) => ({
  filter: NO_FILTER,
  setFilter: (filter) => set({ filter }),
  segment: 'list',
  setSegment: (segment) => set({ segment }),
  openList: (filter = NO_FILTER) => set({ filter, segment: 'list' }),
}));
