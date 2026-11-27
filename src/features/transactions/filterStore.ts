import { create } from 'zustand';

import { NO_FILTER, type TxnFilter } from '@/domain/search';

/**
 * Search text and filters of Tranzacții. Shared so other screens can open the list already
 * filtered (Acasă: tap Venituri → only incomes).
 */
export const useTxnFilter = create<{ filter: TxnFilter; setFilter: (filter: TxnFilter) => void }>((set) => ({
  filter: NO_FILTER,
  setFilter: (filter) => set({ filter }),
}));
