/**
 * @jest-environment node
 */
import { seedDemo } from '@/db/demo';
import type { AppDb } from '@/db/types';
import { biggestChange } from '@/domain/insights';
import { monthRange, lastMonths } from '@/domain/periods';
import type { View } from '@/domain/transfers';
import { getPrimaryAccount, listAccountsWithBalances, netWorthOf } from '@/repositories/accounts';
import { budgetStatusFor, listCategoryBudgets, setBudget } from '@/repositories/budgets';
import { listCategoryTree } from '@/repositories/categories';
import {
  categoryTotals,
  kindTotal,
  monthlyTotals,
  periodSummary,
  subcategoryTotals,
} from '@/repositories/stats';
import {
  groupByDay,
  listForExport,
  listTransactions,
  rowTitle,
  type TransactionListItem,
} from '@/repositories/transactions';
import { buildCsv } from '@/features/data/csv';
import { suggestVendors } from '@/repositories/vendors';
import { getSettings } from '@/repositories/settings';
import { loadHome } from '@/features/home/homeData';

import { createTestDb } from '../helpers/db';

const NOV = monthRange({ year: 2026, month: 11 });
const AS_OF = '2026-11-26T23:59';

let db: AppDb;
let view: View;

beforeAll(async () => {
  db = await createTestDb();
  seedDemo(db);
  const primary = getPrimaryAccount(db);
  if (!primary) throw new Error('no primary account');
  view = { kind: 'overview', perspectiveAccountId: primary.id };
});

describe('demo data matches the mock-ups', () => {
  it('accounts and net worth', () => {
    const balances = Object.fromEntries(listAccountsWithBalances(db, AS_OF).map((a) => [a.name, a.balance]));
    expect(balances).toEqual({
      Portofel: 9360,
      'ING · Cont curent': 3200000,
      'Revolut Credit': -67450,
      'Fond urgență': 300000,
    });
    expect(netWorthOf(db, AS_OF)).toEqual({ assets: 3509360, liabilities: 67450, net: 3441910 });
    expect(getPrimaryAccount(db)?.name).toBe('ING · Cont curent');
  });

  it('November summary', () => {
    const s = periodSummary(db, NOV, view);
    expect(s.income).toBe(3520000);
    expect(s.expenses).toBe(78090);
    expect(s.transfersNet).toBe(-50000);
    // The balance counts transfers out of the current account (decision 3).
    expect(s.balance).toBe(3520000 - 78090 - 50000);
    expect(periodSummary(db, NOV, view, false).balance).toBe(3441910);
  });

  it('category totals roll subcategories up, percentages add to 100', () => {
    const totals = categoryTotals(db, NOV, 'expense');
    expect(totals.map((t) => [t.name, t.amount])).toEqual([
      ['Mâncare', 24050],
      ['Haine', 19900],
      ['Cadouri', 15000],
      ['Sănătate', 6440],
      ['Transport', 5200],
      ['Casă', 3000],
      ['Distracție', 2500],
      ['Altele', 2000],
    ]);
    expect(totals[0]?.count).toBe(3);
    expect(totals.map((t) => t.percent).slice(0, 5)).toEqual([31, 25, 19, 8, 7]);
    expect(totals.reduce((s, t) => s + t.percent, 0)).toBe(100);
  });

  it('day totals in the transactions list', () => {
    const days = groupByDay(listTransactions(db, { range: NOV, view }));
    const byDate = Object.fromEntries(days.map((d) => [d.date, d.total]));
    expect(byDate['2026-11-26']).toBe(-6350);
    expect(byDate['2026-11-25']).toBe(-77400);
    expect(byDate['2026-11-24']).toBe(-27000);
    expect(days[0]?.items.map(rowTitle)).toEqual(['Lidl', 'Bolt']);
  });

  it('a day with income and expenses shows both, not their difference', () => {
    const row = (id: string, signed: number) =>
      ({
        id,
        occurredAt: '2026-11-01T09:00',
        effect: { signed, tone: signed > 0 ? 'income' : 'expense', visible: true, countsInTotal: true },
      }) as unknown as TransactionListItem;
    const [day] = groupByDay([row('salary', 993300), row('rent', -340000)]);
    expect(day).toMatchObject({ income: 993300, expenses: 340000, total: 653300 });
  });

  it('transfer row is shown from the current account', () => {
    const items = listTransactions(db, { range: NOV, view });
    const transfer = items.find((i) => i.type === 'transfer');
    expect(transfer && rowTitle(transfer)).toBe('ING · Cont curent → Fond urgență');
    expect(transfer?.effect).toMatchObject({ signed: -50000, tone: 'expense', direction: 'out' });
  });

  it('the same transfer is + in the savings account view', () => {
    const savings = listAccountsWithBalances(db).find((a) => a.name === 'Fond urgență');
    const items = listTransactions(db, { range: NOV, view: { kind: 'account', accountId: savings!.id } });
    expect(items).toHaveLength(1);
    expect(items[0]?.effect).toMatchObject({ signed: 50000, tone: 'income', direction: 'in' });
  });

  it('category detail: food', () => {
    const food = listCategoryTree(db, 'expense').find((c) => c.name === 'Mâncare')!;
    expect(kindTotal(db, NOV, 'expense', food.id)).toBe(24050);
    expect(listTransactions(db, { range: NOV, view, categoryId: food.id })).toHaveLength(3);
    const trend = monthlyTotals(db, lastMonths({ year: 2026, month: 11 }, 8), 'expense', 1, food.id);
    expect(trend.map((m) => m.total / 100)).toEqual([410, 380, 455, 520, 470, 390, 310, 240.5]);
    expect(subcategoryTotals(db, NOV, food.id).map((s) => [s.name, s.amount])).toEqual([
      ['Cumpărături', 16550],
      ['În oraș', 7500],
    ]);
  });

  it('monthly expense totals Jun–Oct', () => {
    const months = lastMonths({ year: 2026, month: 11 }, 6);
    expect(monthlyTotals(db, months, 'expense').map((m) => m.total / 100)).toEqual([
      1020, 940, 1150, 860, 697, 780.9,
    ]);
  });

  it('budgets', () => {
    const overall = budgetStatusFor(db, NOV, null);
    expect(overall).toMatchObject({ spent: 78090, budget: 250000, percent: 31, remaining: 171910 });
    const food = listCategoryTree(db, 'expense').find((c) => c.name === 'Mâncare')!;
    expect(budgetStatusFor(db, NOV, food.id)?.remaining).toBe(35950);
    const clothes = listCategoryTree(db, 'expense').find((c) => c.name === 'Haine')!;
    expect(budgetStatusFor(db, NOV, clothes.id)?.status).toBe('over');
  });

  it('vendor suggestions', () => {
    expect(suggestVendors(db, '').map((v) => v.name)).toEqual(['Lidl', 'Kaufland', 'Mega Image']);
    expect(suggestVendors(db, 'rest').map((v) => v.name)).toEqual(['Restaurant La Mama']);
  });

  it('vendor suggestions follow the chosen category', () => {
    const cat = (path: string) => {
      const [main, sub] = path.split(' › ');
      const parent = listCategoryTree(db, 'expense').find((c) => c.name === main)!;
      return sub ? parent.children.find((c) => c.name === sub)!.id : parent.id;
    };
    const names = (categoryId: string, query = '') =>
      suggestVendors(db, query, categoryId).map((v) => v.name);
    expect(names(cat('Mâncare'))).toEqual(['Lidl', 'Kaufland', 'Mega Image']);
    expect(names(cat('Mâncare › În oraș'))).toEqual(['Restaurant La Mama', 'Lidl', 'Kaufland']);
    expect(names(cat('Transport'))).toEqual(['Bolt', 'OMV']);
    expect(names(cat('Transport › Taxi / Bolt'))).toEqual(['Bolt', 'OMV']);
    expect(names(cat('Distracție'))).toEqual(['Cinema City']);
    // A category without history suggests nothing; typing still searches every vendor.
    expect(names(cat('Abonamente'))).toEqual([]);
    expect(names(cat('Transport'), 'em')).toEqual(['eMAG', 'Cinema City', 'Dedeman']);
  });

  it('Home shows the primary account by default', () => {
    const home = loadHome(db, { year: 2026, month: 11 });
    expect(home.viewed?.name).toBe('ING · Cont curent');
    expect(home.onPrimary).toBe(true);
    expect(home.balance).toBe(3200000);
    expect(home.flows).toEqual({ moneyIn: 3520000, moneyOut: 78090 });
    // Home shows the month result: income − expenses − transfer out (the balance, decision 3).
    expect(home.monthBalance).toBe(3520000 - 78090 - 50000);
    expect(home.accounts.map((a) => a.name)).toEqual([
      'Portofel',
      'ING · Cont curent',
      'Revolut Credit',
      'Fond urgență',
    ]);
  });

  it('Home account switcher: the same transfer is − on ING and + on the savings account', () => {
    const nov = { year: 2026, month: 11 };
    const ingHome = loadHome(db, nov);
    const ingTransfer = listTransactions(db, { range: NOV, view }).find((r) => r.type === 'transfer');
    expect(ingTransfer?.effect.signed).toBe(-50000);

    const savingsId = ingHome.accounts.find((a) => a.name === 'Fond urgență')!.id;
    const savings = loadHome(db, nov, savingsId);
    expect(savings.onPrimary).toBe(false);
    expect(savings.balance).toBe(300000);
    expect(savings.flows).toEqual({ moneyIn: 50000, moneyOut: 0 });
    expect(savings.monthBalance).toBe(50000);
    expect(savings.recent).toHaveLength(1);
    expect(savings.recent[0]).toMatchObject({ id: ingTransfer?.id, effect: { signed: 50000 } });

    const card = loadHome(db, nov, ingHome.accounts.find((a) => a.name === 'Revolut Credit')!.id);
    expect(card.flows).toEqual({ moneyIn: 0, moneyOut: 67450 });
    expect(card.recent.every((r) => r.accountName === 'Revolut Credit')).toBe(true);
    // Budget and top categories stay about all spending.
    expect(card.budget).toEqual(ingHome.budget);
    expect(card.top).toEqual(ingHome.top);

    // An unknown or deleted account falls back to the primary one.
    expect(loadHome(db, nov, 'missing').viewed?.name).toBe('ING · Cont curent');
  });

  it('budgets: category budgets, most used first', () => {
    expect(listCategoryBudgets(db, NOV).map((b) => [b.name, b.spent, b.budget, b.status])).toEqual([
      ['Haine', 19900, 15000, 'over'],
      ['Mâncare', 24050, 60000, 'ok'],
      ['Transport', 5200, 15000, 'ok'],
      ['Distracție', 2500, 20000, 'ok'],
    ]);
  });

  it('budgets: rollover adds what was left last month', () => {
    const food = listCategoryTree(db, 'expense').find((c) => c.name === 'Mâncare')!;
    setBudget(db, food.id, 60000, true);
    // October food: 310 lei of 600 → 290 lei carried into November.
    expect(budgetStatusFor(db, NOV, food.id)).toMatchObject({ base: 60000, carried: 29000, budget: 89000 });
    setBudget(db, food.id, 60000, false);
    expect(budgetStatusFor(db, NOV, food.id)).toMatchObject({ carried: 0, budget: 60000 });
  });

  it('Home insight compares with October', () => {
    const oct = monthRange({ year: 2026, month: 10 });
    const insight = biggestChange(categoryTotals(db, NOV, 'expense'), categoryTotals(db, oct, 'expense'));
    expect(insight).toMatchObject({ name: 'Mâncare', percent: 22, direction: 'less' });
  });

  it('CSV export has one row per live transaction', () => {
    const rows = listForExport(db);
    const lidl = rows.find((r) => r.vendor === 'Lidl' && r.occurredAt === '2026-11-26T19:00');
    expect(lidl).toMatchObject({
      category: 'Mâncare',
      subcategory: 'Cumpărături',
      account: 'Revolut Credit',
    });
    expect(buildCsv(rows).split(String.fromCharCode(13, 10)).filter(Boolean)).toHaveLength(rows.length + 1);
  });

  it('settings', () => {
    expect(getSettings(db)).toMatchObject({
      profileName: 'Ionuț',
      monthStartDay: 1,
      includeTransfersInBalance: true,
    });
  });
});
