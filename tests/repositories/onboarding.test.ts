/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import { finishOnboarding } from '@/features/onboarding/finishOnboarding';
import { getPrimaryAccount, listAccountsWithBalances } from '@/repositories/accounts';
import { getBudget } from '@/repositories/budgets';
import { getSettings } from '@/repositories/settings';

import { createTestDb } from '../helpers/db';

describe('onboarding', () => {
  it('creates accounts with the bank account as primary, the budget and the name', async () => {
    const db = await createTestDb();
    seedDefaults(db);
    finishOnboarding(db, {
      name: ' Ionuț ',
      cash: { enabled: true, balance: 20000, label: 'Portofel' },
      bank: { enabled: true, balance: 1000000, label: 'Cont curent' },
      card: { enabled: true, owed: 5000, label: 'Card de credit' },
      budget: 250000,
    });
    expect(getPrimaryAccount(db)?.name).toBe('Cont curent');
    expect(listAccountsWithBalances(db).map((a) => [a.name, a.balance])).toEqual([
      ['Portofel', 20000],
      ['Cont curent', 1000000],
      ['Card de credit', -5000],
    ]);
    expect(getBudget(db, null)?.amount).toBe(250000);
    expect(getSettings(db)).toMatchObject({ profileName: 'Ionuț', onboardingDone: true });
  });

  it('always leaves a primary account', async () => {
    const db = await createTestDb();
    seedDefaults(db);
    finishOnboarding(db, {
      name: '',
      cash: { enabled: false, balance: 0, label: 'Portofel' },
      bank: { enabled: false, balance: 0, label: 'Cont curent' },
      card: { enabled: true, owed: 0, label: 'Card' },
      budget: null,
    });
    expect(getPrimaryAccount(db)?.name).toBe('Portofel');
    expect(getBudget(db, null)).toBeUndefined();
  });
});
