/**
 * Demo data that reproduces the approved mock-ups (spec section 7.10), "as of" 26 Nov 2026.
 * Totals: income 35.200; expenses 780,90; net worth 34.419,10 (assets 35.093,60,
 * debts 674,50); food 240,50 in 3 transactions; 25 Nov = −774 lei. Names follow the UI
 * language (categories and accounts use the default names).
 */
import { sql } from 'drizzle-orm';

import { createAccount } from '@/repositories/accounts';
import { setBudget } from '@/repositories/budgets';
import { createTransaction, type TransactionInput } from '@/repositories/transactions';
import { setSetting } from '@/repositories/settings';
import { toLocalDate } from '@/domain/dates';
import { t } from '@/i18n';

import { accountGroups, categories, transactions, type AccountGroupType } from './schema';
import { seedDefaults, seedName } from './seed';
import type { AppDb } from './types';

const lei = (value: number) => Math.round(value * 100);

function groupId(db: AppDb, type: AccountGroupType): string {
  const row = db
    .select()
    .from(accountGroups)
    .where(sql`${accountGroups.type} = ${type}`)
    .get();
  if (!row) throw new Error(`Missing account group ${type}`);
  return row.id;
}

/** A default category by seed key: "food" or "food.lunch" for expenses, "income:salary" for incomes. */
function categoryId(db: AppDb, path: string): string {
  const income = path.startsWith('income:');
  const key = path.replace('income:', '');
  const [parentKey = ''] = key.split('.');
  const parentName = seedName(parentKey);
  const subName = key.includes('.') ? seedName(key) : undefined;
  const kind = income ? 'income' : 'expense';
  const parent = db
    .select()
    .from(categories)
    .where(
      sql`${categories.kind} = ${kind} and ${categories.name} = ${parentName} and ${categories.parentId} is null`,
    )
    .get();
  if (!parent) throw new Error(`Missing category ${path}`);
  if (!subName) return parent.id;
  const sub = db
    .select()
    .from(categories)
    .where(sql`${categories.parentId} = ${parent.id} and ${categories.name} = ${subName}`)
    .get();
  if (!sub) throw new Error(`Missing category ${path}`);
  return sub.id;
}

/** Monthly expense history Apr–Oct 2026 (food amounts and monthly totals from the spec). */
const HISTORY: { month: number; food: number; total: number }[] = [
  { month: 4, food: 410, total: 900 },
  { month: 5, food: 380, total: 880 },
  { month: 6, food: 455, total: 1020 },
  { month: 7, food: 520, total: 940 },
  { month: 8, food: 470, total: 1150 },
  { month: 9, food: 390, total: 860 },
  { month: 10, food: 310, total: 697 },
];

export function hasTransactions(db: AppDb): boolean {
  return (
    (db
      .select({ n: sql<number>`count(*)` })
      .from(transactions)
      .get()?.n ?? 0) > 0
  );
}

/** Seeds defaults plus the demo accounts, transactions and budgets. Run on an empty database. */
export function seedDemo(db: AppDb): void {
  seedDefaults(db);
  db.transaction((tx) => {
    const historyTotal = HISTORY.reduce((s, h) => s + h.total, 0);

    const wallet = createAccount(tx, {
      groupId: groupId(tx, 'cash'),
      name: t('onboarding.wallet'),
      emoji: '💵',
      color: '#12B76A',
      initialBalance: lei(200),
    });
    const ing = createAccount(tx, {
      groupId: groupId(tx, 'bank'),
      name: `ING · ${t('onboarding.bankName')}`,
      emoji: '🏦',
      color: '#FF6200',
      // 32.000 = initial + 35.200 salary − 500 transfer − history paid from ING.
      initialBalance: lei(32000 - 35200 + 500 + historyTotal),
      isPrimary: true,
    });
    const card = createAccount(tx, {
      groupId: groupId(tx, 'credit_card'),
      name: 'Revolut Credit',
      emoji: '💳',
      color: '#101828',
      initialBalance: 0,
      creditLimit: lei(5000),
      statementDay: 30,
      paymentDay: 1,
      paymentAccountId: null,
      last4: '4821',
    });
    const savings = createAccount(tx, {
      groupId: groupId(tx, 'savings'),
      name: t('seed.group.savings'),
      emoji: '🐷',
      color: '#DD2590',
      initialBalance: lei(2500),
      goalAmount: lei(10000),
    });

    const add = (t: Omit<TransactionInput, 'amount'> & { amount: number }) =>
      createTransaction(tx, { ...t, amount: lei(t.amount) });
    const expense = (
      amount: number,
      cat: string,
      accountId: string,
      at: string,
      vendorName?: string,
      note?: string,
    ) =>
      add({
        type: 'expense',
        amount,
        categoryId: categoryId(tx, cat),
        accountId,
        occurredAt: at,
        vendorName,
        note,
      });

    // History, paid from ING. Grocery vendors rotate so the top suggestions are
    // Lidl, Kaufland, Mega Image (as in the mock-up).
    const grocers = ['Lidl', 'Kaufland', 'Mega Image'];
    for (const [i, h] of HISTORY.entries()) {
      const day = (d: number) => `${toLocalDate(2026, h.month, d)}T12:00`;
      expense(h.food * 0.6, 'food.groceries', ing, day(5), grocers[i % grocers.length]);
      expense(h.food * 0.4, 'food.eatingOut', ing, day(18));
      if (h.month === 10) {
        // October is split so the Home insight compares like-for-like categories
        // (food −22% is the largest change; Transport −18% as in the mock-up).
        expense(63.4, 'transport.fuel', ing, day(8));
        expense(170, 'clothes', ing, day(14));
        expense(130, 'gifts', ing, day(20));
        expense(h.total - h.food - 63.4 - 170 - 130, 'health.pharmacy', ing, day(24));
      } else {
        expense(80, 'transport.fuel', ing, day(8));
        expense(200, 'home.utilities', ing, day(12));
        expense(h.total - h.food - 280, 'other', ing, day(22));
      }
    }

    // November 2026.
    add({
      type: 'income',
      amount: 35200,
      categoryId: categoryId(tx, 'income:salary'),
      accountId: ing,
      occurredAt: '2026-11-10T09:00',
    });
    expense(31.4, 'health.doctor', wallet, '2026-11-04T10:30');
    expense(33, 'health.pharmacy', card, '2026-11-06T18:20', 'Catena');
    expense(34, 'transport.fuel', card, '2026-11-08T08:15', 'OMV');
    expense(30, 'home.cleaning', card, '2026-11-12T19:40', 'Dedeman');
    expense(25, 'fun', card, '2026-11-15T21:00', 'Cinema City');
    expense(20, 'other', card, '2026-11-19T13:10');
    expense(120, 'food.groceries', card, '2026-11-24T18:10', 'Kaufland');
    expense(150, 'gifts', card, '2026-11-24T12:30', 'eMAG');
    add({
      type: 'transfer',
      amount: 500,
      accountId: ing,
      toAccountId: savings,
      occurredAt: '2026-11-25T09:00',
    });
    expense(199, 'clothes', card, '2026-11-25T17:30', 'H&M');
    expense(75, 'food.eatingOut', wallet, '2026-11-25T20:15', 'Restaurant La Mama');
    expense(18, 'transport.taxi', card, '2026-11-26T08:40', 'Bolt');
    expense(45.5, 'food.groceries', card, '2026-11-26T19:00', 'Lidl');

    setBudget(tx, null, lei(2500));
    setBudget(tx, categoryId(tx, 'food'), lei(600));
    setBudget(tx, categoryId(tx, 'fun'), lei(200));
    setBudget(tx, categoryId(tx, 'transport'), lei(150));
    setBudget(tx, categoryId(tx, 'clothes'), lei(150));

    setSetting(tx, 'profileName', 'Alex');
    setSetting(tx, 'onboardingDone', true);
    setSetting(tx, 'lastUsedAccountId', card);
  });
}
