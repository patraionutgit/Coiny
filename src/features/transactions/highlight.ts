import { create } from 'zustand';

/** The row to scroll to and highlight briefly after a copy (Transactions list). */
export const useHighlight = create<{ id: string | null; set: (id: string | null) => void }>((set) => ({
  id: null,
  set: (id) => set({ id }),
}));
