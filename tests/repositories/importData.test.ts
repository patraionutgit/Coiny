/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import type { AppDb } from '@/db/types';
import type { ImportedTransaction } from '@/domain/moneyManagerImport';
import {
  accountBalanceOf,
  createAccount,
  listAccountsWithBalances,
  listGroups,
} from '@/repositories/accounts';
import { listCategoryTree } from '@/repositories/categories';
import { planImport, runImport } from '@/repositories/importData';
import { createTransaction, listForExport } from '@/repositories/transactions';

import { createTestDb } from '../helpers/db';

let db: AppDb;
let current: string;

beforeEach(async () => {
  db = await createTestDb();
  seedDefaults(db);
  const bank = listGroups(db).find((g) => g.type === 'bank')!.id;
  current = createAccount(db, {
    groupId: bank,
    name: 'Cont curent',
    initialBalance: 100000,
    isPrimary: true,
  });
});

const rows: ImportedTransaction[] = [
  {
    occurredAt: '2026-06-01T12:00',
    type: 'expense',
    amount: 22200,
    account: 'Card',
    category: { emoji: '🍜', name: 'Mâncare și cumparaturi' },
    subcategory: 'Restaurante',
    note: 'Zema',
  },
  {
    occurredAt: '2026-06-02T09:00',
    type: 'income',
    amount: 998300,
    account: 'Card',
    category: { emoji: '💰', name: 'Salariu' },
    subcategory: null,
    note: 'Salariu',
  },
  {
    occurredAt: '2026-06-03T10:00',
    type: 'expense',
    amount: 5000,
    account: 'Bonuri',
    category: { emoji: '🏡', name: 'Casa' },
    subcategory: 'Curent',
    note: null,
  },
  {
    occurredAt: '2027-09-01T11:07',
    type: 'expense',
    amount: 32500,
    account: 'Card',
    category: { emoji: '🧘🏼', name: 'Sănătate' },
    subcategory: 'Dentist',
    note: 'Implant(12/12)',
  },
];

describe('import from Money Manager', () => {
  it('plans: counts, dates, future rows, account suggestions, new categories', () => {
    const plan = planImport(db, rows, '2026-11-27');
    expect(plan).toMatchObject({
      count: 4,
      expenses: 3,
      incomes: 1,
      first: '2026-06-01',
      last: '2027-09-01',
      future: 1,
      accounts: [
        { name: 'Card', count: 3, suggested: null },
        { name: 'Bonuri', count: 1, suggested: null },
      ],
    });
    // New categories: "Mâncare și cumparaturi" with "Restaurante", "Curent" under the existing
    // "Casă", "Dentist" under the existing "Sănătate". Salary, home and health already exist
    // (matched diacritics-insensitively).
    expect(plan.newCategories).toBe(4);
  });

  it('imports into a mapped account and a new one, reusing matching categories', () => {
    const result = runImport(db, rows, {
      accountMapping: { Card: current, Bonuri: null },
      replaceCategories: false,
    });
    expect(result).toMatchObject({ imported: 4, duplicates: 0, accountsCreated: 1, categoriesCreated: 4 });
    expect(listAccountsWithBalances(db).map((a) => a.name)).toContain('Bonuri');
    // Balance counts only transactions up to now: the 2027 installment is not taken yet.
    expect(accountBalanceOf(db, current, '2026-11-27T23:59')).toBe(100000 - 22200 + 998300);
    const casa = listCategoryTree(db, 'expense').find((c) => c.name === 'Casă')!;
    expect(casa.children.map((c) => c.name)).toContain('Curent');
  });

  it('importing the same file twice adds nothing', () => {
    const options = { accountMapping: { Card: current, Bonuri: current }, replaceCategories: false };
    runImport(db, rows, options);
    expect(runImport(db, rows, options)).toMatchObject({ imported: 0, duplicates: 4 });
    expect(listForExport(db)).toHaveLength(4);
  });

  it('can make the category list match the file', () => {
    const result = runImport(db, rows, {
      accountMapping: { Card: current, Bonuri: current },
      replaceCategories: true,
    });
    expect(result.categoriesArchived).toBeGreaterThan(0);
    expect(listCategoryTree(db, 'expense').map((c) => `${c.emoji} ${c.name}`)).toEqual([
      '🍜 Mâncare și cumparaturi',
      '🏡 Casă',
      '🧘🏼 Sănătate',
    ]);
    expect(
      listCategoryTree(db, 'expense')
        .find((c) => c.name === 'Casă')!
        .children.map((c) => c.name),
    ).toEqual(['Curent']);
    expect(listCategoryTree(db, 'income').map((c) => c.name)).toEqual(['Salariu']);
  });

  it('keeps categories the user already uses', () => {
    const tree = listCategoryTree(db, 'expense');
    const rent = tree.find((c) => c.name === 'Casă')!.children.find((c) => c.name === 'Chirie')!;
    const fun = tree.find((c) => c.name === 'Distracție')!;
    createTransaction(db, {
      type: 'expense',
      amount: 400000,
      accountId: current,
      categoryId: rent.id,
      occurredAt: '2026-11-01T09:00',
    });
    createTransaction(db, {
      type: 'expense',
      amount: 2500,
      accountId: current,
      categoryId: fun.id,
      occurredAt: '2026-11-02T20:00',
    });
    runImport(db, rows, { accountMapping: { Card: current, Bonuri: current }, replaceCategories: true });
    const after = listCategoryTree(db, 'expense');
    expect(after.map((c) => c.name)).toEqual(['Mâncare și cumparaturi', 'Casă', 'Sănătate', 'Distracție']);
    expect(after.find((c) => c.name === 'Casă')!.children.map((c) => c.name)).toEqual(['Chirie', 'Curent']);
  });
});
