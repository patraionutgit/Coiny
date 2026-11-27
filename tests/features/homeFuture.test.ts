/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import type { AppDb } from '@/db/types';
import { addDays, datePart, nowLocal } from '@/domain/dates';
import { monthOf } from '@/domain/periods';
import { loadHome } from '@/features/home/homeData';
import { createAccount, listGroups } from '@/repositories/accounts';
import { listCategoryTree } from '@/repositories/categories';
import { createTransaction } from '@/repositories/transactions';

import { createTestDb } from '../helpers/db';

let db: AppDb;

beforeEach(async () => {
  db = await createTestDb();
  seedDefaults(db);
});

it('Acasă ignores transactions dated after today', () => {
  const bank = listGroups(db).find((g) => g.type === 'bank')!.id;
  const account = createAccount(db, {
    groupId: bank,
    name: 'Cont curent',
    initialBalance: 100000,
    isPrimary: true,
  });
  const food = listCategoryTree(db, 'expense')[0]!.id;
  const today = datePart(nowLocal());
  createTransaction(db, {
    type: 'expense',
    amount: 1000,
    accountId: account,
    categoryId: food,
    occurredAt: `${today}T00:01`,
  });
  createTransaction(db, {
    type: 'expense',
    amount: 50000,
    accountId: account,
    categoryId: food,
    occurredAt: `${addDays(today, 1)}T10:00`,
  });

  const home = loadHome(db, monthOf(today));
  expect(home.balance).toBe(99000);
  expect(home.flows.moneyOut).toBe(1000);
  expect(home.recent.map((r) => r.amount)).toEqual([1000]);
});
