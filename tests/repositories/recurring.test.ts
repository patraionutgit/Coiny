/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import type { AppDb } from '@/db/types';
import { createAccount, listGroups } from '@/repositories/accounts';
import { listCategoryTree } from '@/repositories/categories';
import {
  createRecurring,
  listRecurring,
  monthlyRecurringTotal,
  runDueRecurring,
  stopRecurring,
} from '@/repositories/recurring';
import {
  getTransaction,
  listForExport,
  listTransactions,
  rowTitle,
  updateTransaction,
} from '@/repositories/transactions';

import { createTestDb } from '../helpers/db';

let db: AppDb;
let ing: string;
let subs: string;

beforeEach(async () => {
  db = await createTestDb();
  seedDefaults(db);
  const bank = listGroups(db).find((g) => g.type === 'bank')!.id;
  ing = createAccount(db, { groupId: bank, name: 'ING', initialBalance: 100000, isPrimary: true });
  subs = listCategoryTree(db, 'expense').find((c) => c.name === 'Abonamente')!.id;
});

const netflix = (occurredAt: string, installments: number | null = null) =>
  createRecurring(
    db,
    { type: 'expense', amount: 4900, accountId: ing, categoryId: subs, vendorName: 'Netflix', occurredAt },
    'monthly',
    installments,
    '2026-11-27',
  );

const dates = () =>
  listForExport(db)
    .map((r) => r.occurredAt)
    .sort();

describe('recurring transactions', () => {
  it('saves the first transaction linked to a rule and shows the next one', () => {
    const id = netflix('2026-11-03T20:00');
    expect(getTransaction(db, id)?.recurringRuleId).toBeTruthy();
    expect(dates()).toEqual(['2026-11-03T20:00']);
    const [item] = listRecurring(db, '2026-11-27', '2026-12-27');
    expect(item).toMatchObject({
      title: 'Netflix',
      amount: 4900,
      frequency: 'monthly',
      nextRunAt: '2026-12-03',
      accountName: 'ING',
      installment: null,
      upcoming: ['2026-12-03T20:00'],
    });
  });

  it('creates missed occurrences when the app opens, once', () => {
    netflix('2026-11-03T20:00');
    expect(runDueRecurring(db, '2027-01-10')).toBe(2);
    expect(runDueRecurring(db, '2027-01-10')).toBe(0);
    expect(dates()).toEqual(['2026-11-03T20:00', '2026-12-03T20:00', '2027-01-03T20:00']);
  });

  it('a backdated start creates the occurrences already due', () => {
    netflix('2026-09-03T20:00');
    expect(dates()).toEqual(['2026-09-03T20:00', '2026-10-03T20:00', '2026-11-03T20:00']);
  });

  it('installments stop the rule', () => {
    netflix('2026-11-03T20:00', 3);
    expect(listRecurring(db, '2026-11-27', '2026-12-27')[0]?.installment).toEqual({ next: 2, total: 3 });
    runDueRecurring(db, '2027-06-01');
    expect(dates()).toHaveLength(3);
    expect(listRecurring(db, '2027-06-01', '2027-07-01')).toEqual([]);
  });

  it('stopping keeps past transactions and creates no new ones', () => {
    netflix('2026-11-03T20:00');
    const [item] = listRecurring(db, '2026-11-27', '2026-12-27');
    stopRecurring(db, item!.id);
    expect(runDueRecurring(db, '2027-06-01')).toBe(0);
    expect(dates()).toEqual(['2026-11-03T20:00']);
  });

  it('editing a generated transaction keeps its link to the rule', () => {
    const id = netflix('2026-11-03T20:00');
    const ruleId = getTransaction(db, id)?.recurringRuleId;
    updateTransaction(db, id, {
      type: 'expense',
      amount: 5900,
      accountId: ing,
      categoryId: subs,
      occurredAt: '2026-11-03T20:00',
    });
    expect(getTransaction(db, id)).toMatchObject({ amount: 5900, recurringRuleId: ruleId });
  });

  it('monthly total of recurring expenses', () => {
    netflix('2026-11-03T20:00');
    createRecurring(
      db,
      {
        type: 'expense',
        amount: 12000,
        accountId: ing,
        categoryId: subs,
        vendorName: 'iCloud',
        occurredAt: '2026-11-10T09:00',
      },
      'yearly',
      null,
      '2026-11-27',
    );
    expect(monthlyRecurringTotal(listRecurring(db, '2026-11-27', '2026-12-27'))).toBe(4900 + 1000);
  });

  it('installments are written ahead for every month and numbered', () => {
    createRecurring(
      db,
      {
        type: 'expense',
        amount: 100,
        accountId: ing,
        categoryId: subs,
        vendorName: 'BCR',
        occurredAt: '2026-12-01T10:00',
      },
      'monthly',
      3,
      '2026-11-27',
    );
    expect(dates()).toEqual(['2026-12-01T10:00', '2027-01-01T10:00', '2027-02-01T10:00']);
    expect(runDueRecurring(db, '2027-06-01')).toBe(0);
    const view = { kind: 'overview' as const, perspectiveAccountId: ing };
    const titles = listTransactions(db, { range: { start: '2026-12-01', end: '2027-03-01' }, view }).map(
      rowTitle,
    );
    expect(titles.sort()).toEqual(['BCR (1/3)', 'BCR (2/3)', 'BCR (3/3)']);
  });

  it('stopping an installment plan removes the future installments', () => {
    netflix('2026-11-03T20:00', 4);
    const [item] = listRecurring(db, '2026-11-27', '2026-12-27');
    stopRecurring(db, item!.id, '2026-12-10');
    expect(dates()).toEqual(['2026-11-03T20:00', '2026-12-03T20:00']);
  });
});
