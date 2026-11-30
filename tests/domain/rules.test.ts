import { accountBalance, amountOwed, creditUsage, goalProgress, netWorth } from '@/domain/balances';
import {
  budgetProgress,
  budgetStatus,
  dailyAllowance,
  nextBudget,
  percentChange,
  sharePercents,
} from '@/domain/budgets';
import { copyFields, copyOccurredAt } from '@/domain/copy';
import { effectOf, netTotal, summarize, transferOutflow, type TxnLike, type View } from '@/domain/transfers';
import {
  affinityFrom,
  cleanVendorName,
  matchVendors,
  normalizeName,
  topVendors,
  vendorsForCategory,
} from '@/domain/vendors';

const ING = 'ing';
const SAV = 'savings';
const CARD = 'card';
const overview: View = { kind: 'overview', perspectiveAccountId: ING };

const expense: TxnLike = { type: 'expense', amount: 7500, accountId: CARD };
const income: TxnLike = { type: 'income', amount: 3520000, accountId: ING };
const toSavings: TxnLike = { type: 'transfer', amount: 50000, accountId: ING, toAccountId: SAV };
const fromSavings: TxnLike = { type: 'transfer', amount: 20000, accountId: SAV, toAccountId: ING };
const between: TxnLike = { type: 'transfer', amount: 10000, accountId: CARD, toAccountId: SAV };

describe('transfer sign rules (overview from the current account)', () => {
  it('shows an outgoing transfer as red minus that counts in the day total', () => {
    expect(effectOf(toSavings, overview)).toMatchObject({
      signed: -50000,
      tone: 'expense',
      countsInTotal: true,
      direction: 'out',
    });
  });

  it('shows an incoming transfer as green plus', () => {
    expect(effectOf(fromSavings, overview)).toMatchObject({ signed: 20000, tone: 'income', direction: 'in' });
  });

  it('shows transfers between other accounts in blue, outside totals', () => {
    expect(effectOf(between, overview)).toMatchObject({
      tone: 'transfer',
      countsInTotal: false,
      visible: true,
    });
  });

  it('includes the fee in the outflow', () => {
    const withFee = { ...toSavings, fee: 250 };
    expect(transferOutflow(withFee)).toBe(50250);
    expect(effectOf(withFee, overview).signed).toBe(-50250);
  });

  it('day total of 25 nov = −774 lei', () => {
    const day: TxnLike[] = [{ ...expense }, { type: 'expense', amount: 19900, accountId: CARD }, toSavings];
    expect(netTotal(day, overview)).toBe(-77400);
  });

  it('income/expenses exclude transfers; the balance includes them by default', () => {
    const s = summarize([income, expense, toSavings], overview);
    expect(s).toEqual({ income: 3520000, expenses: 7500, transfersNet: -50000, balance: 3462500 });
    expect(summarize([income, expense, toSavings], overview, false).balance).toBe(3512500);
  });
});

describe('transfer sign rules (single account view)', () => {
  const savingsView: View = { kind: 'account', accountId: SAV };

  it('the same transfer is + in the destination account', () => {
    expect(effectOf(toSavings, savingsView)).toMatchObject({ signed: 50000, tone: 'income', visible: true });
    expect(effectOf(toSavings, { kind: 'account', accountId: ING }).signed).toBe(-50000);
  });

  it('hides transactions of other accounts', () => {
    expect(effectOf(expense, savingsView).visible).toBe(false);
    expect(effectOf(income, savingsView).visible).toBe(false);
    expect(netTotal([expense, income, toSavings], savingsView)).toBe(50000);
  });
});

describe('balances', () => {
  it('computes balance from flows', () => {
    expect(
      accountBalance(100000, {
        incomes: 5000,
        expenses: 2000,
        transfersOut: 1000,
        fees: 50,
        transfersIn: 300,
      }),
    ).toBe(102250);
    expect(accountBalance(9360)).toBe(9360);
  });

  it('computes net worth like the demo data', () => {
    expect(netWorth([9360, 3200000, -67450, 300000])).toEqual({
      assets: 3509360,
      liabilities: 67450,
      net: 3441910,
    });
  });

  it('credit card and savings helpers', () => {
    expect(amountOwed(-67450)).toBe(67450);
    expect(amountOwed(100)).toBe(0);
    expect(creditUsage(-67450, 500000)).toBeCloseTo(0.1349);
    expect(creditUsage(-100, null)).toBe(0);
    expect(goalProgress(300000, 1000000)).toBe(0.3);
    expect(goalProgress(2000000, 1000000)).toBe(1);
  });
});

describe('budgets', () => {
  it('monthly budget progress like Home', () => {
    const p = budgetProgress(78090, 250000);
    expect(p.percent).toBe(31);
    expect(p.remaining).toBe(171910);
    expect(p.status).toBe('ok');
  });

  it('status thresholds', () => {
    expect(budgetStatus(0.74)).toBe('ok');
    expect(budgetStatus(0.75)).toBe('warning');
    expect(budgetStatus(1)).toBe('warning');
    expect(budgetStatus(1.01)).toBe('over');
    expect(budgetProgress(19900, 15000).status).toBe('over');
  });

  it('daily allowance and rollover', () => {
    expect(dailyAllowance(171910, 4)).toBe(42977);
    expect(dailyAllowance(-5, 4)).toBe(0);
    expect(nextBudget(250000, 200000, true)).toBe(300000);
    expect(nextBudget(250000, 300000, true)).toBe(250000);
    expect(nextBudget(250000, 0, false)).toBe(250000);
  });

  it('percent shares always add up to 100', () => {
    const demo = [24050, 19900, 15000, 6440, 5200, 3000, 2500, 2000];
    const shares = sharePercents(demo);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
    expect(shares.slice(0, 5)).toEqual([31, 25, 19, 8, 7]);
    expect(sharePercents([1, 1, 1])).toEqual([34, 33, 33]);
    expect(sharePercents([0, 0])).toEqual([0, 0]);
  });

  it('percent change', () => {
    expect(percentChange(69700, 78090)).toBe(12);
    expect(percentChange(31000, 24050)).toBe(-22);
    expect(percentChange(0, 100)).toBeNull();
  });
});

describe('copy to another day', () => {
  it('keeps the time of day', () => {
    expect(copyOccurredAt('2026-11-25T17:30', '2026-11-27')).toBe('2026-11-27T17:30');
  });

  it('drops id and receipt, sets copiedFromId', () => {
    const copy = copyFields(
      { id: 'a', occurredAt: '2026-11-25T17:30', receiptUri: 'file://x.jpg', amount: 19900 },
      '2026-11-27',
    );
    expect(copy).toEqual({
      occurredAt: '2026-11-27T17:30',
      receiptUri: null,
      amount: 19900,
      copiedFromId: 'a',
    });
  });
});

describe('vendors', () => {
  const vendors = [
    { name: 'Lidl', useCount: 12 },
    { name: 'Kaufland', useCount: 8 },
    { name: 'Mega Image', useCount: 5 },
    { name: 'Cărturești', useCount: 2 },
    { name: 'Carrefour', useCount: 3 },
    { name: 'Profi', useCount: 1 },
  ].map((v) => ({ ...v, id: v.name }));

  it('normalizes case and diacritics', () => {
    expect(normalizeName('  Cărturești ')).toBe('carturesti');
    expect(cleanVendorName('  Mega   Image ')).toBe('Mega Image');
  });

  it('top vendors by use', () => {
    expect(topVendors(vendors).map((v) => v.name)).toEqual(['Lidl', 'Kaufland', 'Mega Image']);
  });

  it('matches prefixes first, ignoring diacritics', () => {
    expect(matchVendors('car', vendors).map((v) => v.name)).toEqual(['Carrefour', 'Cărturești']);
    expect(matchVendors('CARTU', vendors).map((v) => v.name)).toEqual(['Cărturești']);
    expect(matchVendors('land', vendors).map((v) => v.name)).toEqual(['Kaufland']);
    expect(matchVendors('i', vendors, 5)).toHaveLength(4);
  });

  it('the chosen category suggests its vendors, then its family', () => {
    const affinity = affinityFrom(
      [
        { vendorId: 'Profi', categoryId: 'groceries', count: 2 },
        { vendorId: 'Carrefour', categoryId: 'groceries', count: 1 },
        { vendorId: 'Lidl', categoryId: 'eating-out', count: 9 },
      ],
      new Set(['groceries']),
    );
    expect(vendorsForCategory(vendors, affinity).map((v) => v.name)).toEqual(['Profi', 'Carrefour', 'Lidl']);
    expect(vendorsForCategory(vendors, new Map())).toEqual([]);
    // While typing, the category's vendors come first within prefix matches.
    expect(matchVendors('car', vendors, 5, affinity).map((v) => v.name)).toEqual(['Carrefour', 'Cărturești']);
    expect(matchVendors('l', vendors, 5, affinity).map((v) => v.name)).toEqual(['Lidl', 'Kaufland']);
  });
});
