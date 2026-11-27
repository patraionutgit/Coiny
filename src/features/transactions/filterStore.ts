import { create } from 'zustand';

import { NO_FILTER, type TxnFilter } from '@/domain/search';

export type TxnSegment = 'list' | 'calendar' | 'monthly';

/**
 * Search text, filters and view (Listă / Calendar / Lunar) of Tranzacții. Shared so other
 * screens can open it in a given state (Acasă: Vezi tot → Listă; tap Venituri → only incomes).
 */
export const useTxnFilter = create<{
  filter: TxnFilter;
  setFilter: (filter: TxnFilter) => void;
  segment: TxnSegment;
  setSegment: (segment: TxnSegment) => void;
  /** Opens Tranzacții as a list with the given filter (none by default). */
  openList: (filter?: TxnFilter) => void;
}>((set) => ({
  filter: NO_FILTER,
  setFilter: (filter) => set({ filter }),
  segment: 'list',
  setSegment: (segment) => set({ segment }),
  openList: (filter = NO_FILTER) => set({ filter, segment: 'list' }),
}));
