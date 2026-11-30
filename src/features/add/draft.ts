import { create } from 'zustand';

import { evaluate, pressKey, type KeypadKey } from '@/domain/calculator';
import type { LocalDateTime } from '@/domain/dates';
import type { Bani } from '@/domain/money';
import type { Frequency } from '@/domain/recurrence';
import type { TransactionType } from '@/domain/transfers';

/** The transaction being added or edited. Amount is kept as the typed expression. */
export type Draft = {
  /** Identifies the sheet instance that initialised the draft. */
  sessionId: string;
  editingId: string | null;
  type: TransactionType;
  expr: string;
  categoryId: string | null;
  accountId: string | null;
  toAccountId: string | null;
  fee: Bani;
  occurredAt: LocalDateTime;
  vendor: string;
  note: string;
  /** New transactions only: repeat it (null = does not repeat). */
  repeat: Frequency | null;
  installments: number | null;
  /** Editing a transaction created by a recurring rule. */
  recurringRuleId: string | null;
};

type Actions = {
  reset: (draft: Partial<Draft> & Pick<Draft, 'occurredAt' | 'sessionId'>) => void;
  set: (patch: Partial<Draft>) => void;
  press: (key: KeypadKey) => void;
  setType: (type: TransactionType) => void;
  /** After "save and add another": clears amount, category, vendor and note; keeps account and date. */
  clearForNext: () => void;
};

const EMPTY: Omit<Draft, 'occurredAt' | 'sessionId'> = {
  editingId: null,
  type: 'expense',
  expr: '',
  categoryId: null,
  accountId: null,
  toAccountId: null,
  fee: 0,
  vendor: '',
  note: '',
  repeat: null,
  installments: null,
  recurringRuleId: null,
};

export const useDraft = create<Draft & Actions>((set, get) => ({
  ...EMPTY,
  sessionId: '',
  occurredAt: '',
  reset: (draft) => set({ ...EMPTY, ...draft }),
  set: (patch) => set(patch),
  press: (key) => {
    const { type, expr } = get();
    // Transfers use a digits-only keypad.
    if (type === 'transfer' && ['+', '−', '×', '÷'].includes(key)) return;
    set({ expr: pressKey(expr, key) });
  },
  setType: (type) => {
    const current = get();
    if (current.type === type) return;
    // Category kinds differ between expense and income; transfers have none.
    // Transfers cannot hold an operation, so collapse the expression to its result.
    const value = evaluate(current.expr);
    const expr = type === 'transfer' && /[+−×÷]/.test(current.expr) ? bankText(value) : current.expr;
    set({ type, categoryId: null, expr });
  },
  clearForNext: () =>
    set({ expr: '', categoryId: null, vendor: '', note: '', fee: 0, repeat: null, installments: null }),
}));

/** Bani → keypad text ("4550" → "45,5", "3520000" → "35200"). */
export function bankText(value: Bani): string {
  if (value <= 0) return '';
  const lei = Math.floor(value / 100);
  const bani = value % 100;
  if (bani === 0) return String(lei);
  return `${lei},${String(bani).padStart(2, '0').replace(/0$/, '')}`;
}

/** Whether the user typed more than an amount (asks before discarding). */
export function hasExtraInput(d: Draft): boolean {
  return !!(d.categoryId || d.vendor.trim() || d.note.trim() || d.fee || d.repeat);
}
