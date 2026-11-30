/**
 * How a transaction is shown and counted from a point of view.
 *
 * Two kinds of view:
 * - 'overview': every account's expenses and incomes, with transfers seen from the
 *   perspective account (the primary current account by default). This is the default
 *   Transactions / Home view.
 * - 'account': only transactions that touch one account, signed from that account
 *   (used by the planned account switcher and the account detail screen).
 *
 * A transfer is stored once (account_id = from, to_account_id = to) and appears with "−"
 * from the source account's view and "+" from the destination account's view.
 */
import type { Bani } from './money';

export type TransactionType = 'expense' | 'income' | 'transfer';

export type TxnLike = {
  type: TransactionType;
  amount: Bani;
  fee?: Bani | null;
  accountId: string;
  toAccountId?: string | null;
};

export type View =
  { kind: 'overview'; perspectiveAccountId: string } | { kind: 'account'; accountId: string };

export type Tone = 'expense' | 'income' | 'transfer';
export type TransferDirection = 'out' | 'in' | 'between';

export type Effect = {
  /** Signed amount to display and to add to totals (0 when the row is outside the view). */
  signed: Bani;
  tone: Tone;
  /** Whether the row is listed in this view. */
  visible: boolean;
  /** Whether `signed` counts in the day total / month balance. */
  countsInTotal: boolean;
  /** Set for transfers only. */
  direction?: TransferDirection;
};

/** Money leaving the source account for a transfer: amount plus fee. */
export function transferOutflow(t: TxnLike): Bani {
  return t.amount + (t.fee ?? 0);
}

function transferEffect(t: TxnLike, viewAccountId: string, listOthers: boolean): Effect {
  if (t.accountId === viewAccountId) {
    return {
      signed: -transferOutflow(t),
      tone: 'expense',
      visible: true,
      countsInTotal: true,
      direction: 'out',
    };
  }
  if (t.toAccountId === viewAccountId) {
    return { signed: t.amount, tone: 'income', visible: true, countsInTotal: true, direction: 'in' };
  }
  return {
    signed: t.amount,
    tone: 'transfer',
    visible: listOthers,
    countsInTotal: false,
    direction: 'between',
  };
}

export function effectOf(t: TxnLike, view: View): Effect {
  if (view.kind === 'overview') {
    if (t.type === 'transfer') return transferEffect(t, view.perspectiveAccountId, true);
    return t.type === 'expense'
      ? { signed: -t.amount, tone: 'expense', visible: true, countsInTotal: true }
      : { signed: t.amount, tone: 'income', visible: true, countsInTotal: true };
  }

  if (t.type === 'transfer') return transferEffect(t, view.accountId, false);
  const visible = t.accountId === view.accountId;
  const signed = t.type === 'expense' ? -t.amount : t.amount;
  return { signed: visible ? signed : 0, tone: t.type, visible, countsInTotal: visible };
}

/** Sum of the signed amounts that count in the view (day totals). */
export function netTotal(txns: readonly TxnLike[], view: View): Bani {
  let total = 0;
  for (const t of txns) {
    const e = effectOf(t, view);
    if (e.countsInTotal) total += e.signed;
  }
  return total;
}

export type Summary = { income: Bani; expenses: Bani; transfersNet: Bani; balance: Bani };

/**
 * Income / expenses / balance ("Sold") for a set of transactions in a view.
 * Income and expenses never include transfers. Balance = income − expenses,
 * plus the net of transfers into/out of the viewed account when `includeTransfers` is on.
 */
export function summarize(txns: readonly TxnLike[], view: View, includeTransfers = true): Summary {
  let income = 0;
  let expenses = 0;
  let transfersNet = 0;
  for (const t of txns) {
    const e = effectOf(t, view);
    if (!e.visible || !e.countsInTotal) continue;
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expenses += t.amount;
    else transfersNet += e.signed;
  }
  return {
    income,
    expenses,
    transfersNet,
    balance: income - expenses + (includeTransfers ? transfersNet : 0),
  };
}
