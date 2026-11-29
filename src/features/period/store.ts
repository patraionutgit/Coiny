import { create } from 'zustand';

import { datePart, nowLocal } from '@/domain/dates';
import { addMonths, monthOf, type MonthKey, type MonthStart } from '@/domain/periods';

/** The month shown on Acasă, Tranzacții and Statistici (shared, so switching tabs keeps it). */
export const usePeriod = create<{
  month: MonthKey;
  setMonth: (month: MonthKey) => void;
  shift: (delta: number) => void;
  /** Re-anchors on the current month for a month start day (call when settings load or change). */
  resetToToday: (monthStart: MonthStart) => void;
}>((set, get) => ({
  month: monthOf(datePart(nowLocal())),
  setMonth: (month) => set({ month }),
  shift: (delta) => set({ month: addMonths(get().month, delta) }),
  resetToToday: (monthStartDay) => set({ month: monthOf(datePart(nowLocal()), monthStartDay) }),
}));
