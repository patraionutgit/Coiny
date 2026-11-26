import { evaluate } from '@/domain/calculator';
import { formatMoney } from '@/domain/money';
import { t } from '@/i18n';
import type { TransactionInput } from '@/repositories/transactions';

import type { Draft } from './draft';

export type SaveCheck =
  | { ok: true; input: TransactionInput }
  | { ok: false; reason: 'amount' | 'category' | 'account' | 'sameAccount' };

/** Validates a draft and turns it into a repository input. */
export function checkDraft(draft: Draft): SaveCheck {
  const amount = evaluate(draft.expr);
  if (amount <= 0) return { ok: false, reason: 'amount' };
  if (!draft.accountId) return { ok: false, reason: 'account' };
  if (draft.type === 'transfer') {
    if (!draft.toAccountId) return { ok: false, reason: 'account' };
    if (draft.toAccountId === draft.accountId) return { ok: false, reason: 'sameAccount' };
  } else if (!draft.categoryId) {
    return { ok: false, reason: 'category' };
  }
  return {
    ok: true,
    input: {
      type: draft.type,
      amount,
      accountId: draft.accountId,
      toAccountId: draft.type === 'transfer' ? draft.toAccountId : null,
      fee: draft.type === 'transfer' ? draft.fee : 0,
      categoryId: draft.type === 'transfer' ? null : draft.categoryId,
      vendorName: draft.type === 'transfer' ? null : draft.vendor.trim() || null,
      note: draft.note.trim() || null,
      occurredAt: draft.occurredAt,
      receiptUri: draft.receiptUri,
    },
  };
}

/** "Cheltuială salvată · 45,50 lei · Mâncare › Prânz · Lidl" */
export function savedMessage(input: TransactionInput, categoryText: string | null, edited: boolean): string {
  const head = edited ? t('add.updated') : t(`add.saved.${input.type}`);
  return [head, formatMoney(input.amount), categoryText, input.vendorName].filter(Boolean).join(' · ');
}
