/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import { settings } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { monthRange } from '@/domain/periods';
import {
  accountBalanceOf,
  createAccount,
  getPrimaryAccount,
  listGroups,
  setPrimaryAccount,
} from '@/repositories/accounts';
import { createCategory, listCategoryTree, removeCategory } from '@/repositories/categories';
import { getSettings, setSetting } from '@/repositories/settings';
import {
  copyTransactionToDate,
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  restoreTransaction,
  TransactionValidationError,
  updateTransaction,
} from '@/repositories/transactions';
import { suggestVendors } from '@/repositories/vendors';

import { createTestDb } from '../helpers/db';

let db: AppDb;
let ing: string;
let savings: string;
let food: string;
let lunch: string;

beforeEach(async () => {
  db = await createTestDb();
  seedDefaults(db);
  const groups = listGroups(db);
  const bank = groups.find((g) => g.type === 'bank')!.id;
  ing = createAccount(db, { groupId: bank, name: 'ING', initialBalance: 100000, isPrimary: true });
  savings = createAccount(db, { groupId: groups.find((g) => g.type === 'savings')!.id, name: 'Economii' });
  const tree = listCategoryTree(db, 'expense');
  const foodNode = tree.find((c) => c.name === 'Mâncare')!;
  food = foodNode.id;
  lunch = foodNode.children.find((c) => c.name === 'Prânz')!.id;
});

const expense = (over: Partial<Parameters<typeof createTransaction>[1]> = {}) =>
  createTransaction(db, {
    type: 'expense',
    amount: 4550,
    accountId: ing,
    categoryId: lunch,
    occurredAt: '2026-11-26T19:00',
    ...over,
  });

describe('defaults', () => {
  it('seeds 8 groups, 12 expense and 5 income categories once', () => {
    expect(listGroups(db)).toHaveLength(8);
    expect(listCategoryTree(db, 'expense')).toHaveLength(12);
    expect(listCategoryTree(db, 'income')).toHaveLength(5);
    expect(listCategoryTree(db, 'expense')[0]?.children.map((c) => c.name)).toEqual([
      'Prânz',
      'Cină',
      'În oraș',
      'Băuturi',
      'Cumpărături',
    ]);
    seedDefaults(db);
    expect(listGroups(db)).toHaveLength(8);
  });
});

describe('accounts', () => {
  it('keeps exactly one primary account', () => {
    setPrimaryAccount(db, savings);
    expect(getPrimaryAccount(db)?.id).toBe(savings);
    setPrimaryAccount(db, ing);
    expect(getPrimaryAccount(db)?.id).toBe(ing);
  });

  it('transfer updates both balances, fee charged to the source', () => {
    createTransaction(db, {
      type: 'transfer',
      amount: 50000,
      fee: 250,
      accountId: ing,
      toAccountId: savings,
      occurredAt: '2026-11-25T09:00',
    });
    expect(accountBalanceOf(db, ing)).toBe(100000 - 50250);
    expect(accountBalanceOf(db, savings)).toBe(50000);
  });
});

describe('transactions', () => {
  it('creates an expense with a vendor and reduces the balance', () => {
    const id = expense({ vendorName: '  Lidl ' });
    expect(getTransaction(db, id)).toMatchObject({
      amount: 4550,
      categoryId: lunch,
      fee: 0,
      toAccountId: null,
    });
    expect(accountBalanceOf(db, ing)).toBe(100000 - 4550);
    expect(suggestVendors(db, '')[0]).toMatchObject({ name: 'Lidl', useCount: 1, lastCategoryId: lunch });
  });

  it('reuses vendors case- and diacritics-insensitively, keeping the first casing', () => {
    expense({ vendorName: 'Cărturești' });
    expense({ vendorName: 'carturesti' });
    const [v] = suggestVendors(db, 'cart');
    expect(v).toMatchObject({ name: 'Cărturești', useCount: 2 });
  });

  it('validates amounts, categories and transfer accounts', () => {
    expect(() => expense({ amount: 0 })).toThrow(TransactionValidationError);
    expect(() => expense({ amount: 12.5 })).toThrow(TransactionValidationError);
    expect(() => expense({ categoryId: null })).toThrow(TransactionValidationError);
    expect(() =>
      createTransaction(db, {
        type: 'transfer',
        amount: 100,
        accountId: ing,
        toAccountId: ing,
        occurredAt: '2026-11-26T10:00',
      }),
    ).toThrow(TransactionValidationError);
  });

  it('updates a transaction and clears transfer-only fields for expenses', () => {
    const id = expense();
    updateTransaction(db, id, {
      type: 'income',
      amount: 1000,
      accountId: ing,
      categoryId: listCategoryTree(db, 'income')[0]!.id,
      occurredAt: '2026-11-26T19:00',
      toAccountId: savings,
    });
    expect(getTransaction(db, id)).toMatchObject({ type: 'income', amount: 1000, toAccountId: null });
  });

  it('soft-deletes and restores (undo)', () => {
    const id = expense();
    deleteTransaction(db, id);
    expect(accountBalanceOf(db, ing)).toBe(100000);
    const nov = monthRange({ year: 2026, month: 11 });
    const view = { kind: 'overview' as const, perspectiveAccountId: ing };
    expect(listTransactions(db, { range: nov, view })).toHaveLength(0);
    restoreTransaction(db, id);
    expect(listTransactions(db, { range: nov, view })).toHaveLength(1);
  });

  it('copies to another day keeping the time, without the receipt', () => {
    const id = expense({ occurredAt: '2026-11-25T17:30', receiptUri: 'file://bon.jpg', note: 'test' });
    const copyId = copyTransactionToDate(db, id, '2026-11-27');
    expect(getTransaction(db, copyId)).toMatchObject({
      occurredAt: '2026-11-27T17:30',
      receiptUri: null,
      copiedFromId: id,
      amount: 4550,
      categoryId: lunch,
      note: 'test',
    });
    expect(getTransaction(db, id)?.occurredAt).toBe('2026-11-25T17:30');
  });
});

describe('categories', () => {
  it('archives used categories and deletes unused ones', () => {
    const extra = createCategory(db, { kind: 'expense', name: 'Test', emoji: '🧪' });
    expect(removeCategory(db, extra)).toBe('deleted');
    expense({ categoryId: food });
    expect(removeCategory(db, food)).toBe('archived');
    expect(listCategoryTree(db, 'expense').some((c) => c.id === food)).toBe(false);
    expect(listCategoryTree(db, 'expense', true).some((c) => c.id === food)).toBe(true);
  });
});

describe('settings', () => {
  it('round-trips values and falls back to defaults on corrupt data', () => {
    setSetting(db, 'monthStartDay', 15);
    expect(getSettings(db).monthStartDay).toBe(15);
    db.insert(settings).values({ key: 'weekStart', value: '{oops' }).run();
    expect(getSettings(db).weekStart).toBe(1);
  });
});
