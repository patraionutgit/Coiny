import {
  activeFilterCount,
  isFiltering,
  matchesFilter,
  NO_FILTER,
  toggleType,
  type Searchable,
} from '@/domain/search';

const lidl: Searchable = {
  type: 'expense',
  amount: 4550,
  accountId: 'card',
  toAccountId: null,
  categoryId: 'groceries',
  parentCategoryId: 'food',
  vendorName: 'Lidl',
  note: 'pâine și lapte',
  categoryName: 'Cumpărături',
  parentCategoryName: 'Mâncare',
  accountName: 'Revolut Credit',
  toAccountName: null,
};

const transfer: Searchable = {
  type: 'transfer',
  amount: 50000,
  accountId: 'ing',
  toAccountId: 'savings',
  categoryId: null,
  parentCategoryId: null,
  vendorName: null,
  note: 'Economii lunare',
  categoryName: null,
  parentCategoryName: null,
  accountName: 'ING · Cont curent',
  toAccountName: 'Fond urgență',
};

const q = (query: string) => ({ ...NO_FILTER, query });

describe('search', () => {
  it('matches vendor, note, category and account without diacritics', () => {
    expect(matchesFilter(lidl, q('lidl'))).toBe(true);
    expect(matchesFilter(lidl, q('paine'))).toBe(true);
    expect(matchesFilter(lidl, q('mancare'))).toBe(true);
    expect(matchesFilter(lidl, q('revolut'))).toBe(true);
    expect(matchesFilter(transfer, q('fond urgenta'))).toBe(true);
    expect(matchesFilter(lidl, q('kaufland'))).toBe(false);
  });

  it('every word must match', () => {
    expect(matchesFilter(lidl, q('lidl lapte'))).toBe(true);
    expect(matchesFilter(lidl, q('lidl bere'))).toBe(false);
  });

  it('matches amounts', () => {
    expect(matchesFilter(lidl, q('45,50'))).toBe(true);
    expect(matchesFilter(lidl, q('45.5'))).toBe(true);
    expect(matchesFilter(lidl, q('45'))).toBe(true);
    expect(matchesFilter(transfer, q('500'))).toBe(true);
    expect(matchesFilter(lidl, q('46'))).toBe(false);
  });
});

describe('filters', () => {
  it('type, account (either side of a transfer) and category (with subcategories)', () => {
    expect(matchesFilter(lidl, { ...NO_FILTER, type: 'expense' })).toBe(true);
    expect(matchesFilter(lidl, { ...NO_FILTER, type: 'income' })).toBe(false);
    expect(matchesFilter(transfer, { ...NO_FILTER, accountId: 'savings' })).toBe(true);
    expect(matchesFilter(lidl, { ...NO_FILTER, accountId: 'ing' })).toBe(false);
    expect(matchesFilter(lidl, { ...NO_FILTER, categoryId: 'food' })).toBe(true);
    expect(matchesFilter(lidl, { ...NO_FILTER, categoryId: 'groceries' })).toBe(true);
    expect(matchesFilter(transfer, { ...NO_FILTER, categoryId: 'food' })).toBe(false);
  });

  it('counts active filters', () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
    expect(isFiltering(q(' '))).toBe(false);
    expect(activeFilterCount({ ...NO_FILTER, type: 'expense', accountId: 'card' })).toBe(2);
  });
});

describe('toggleType', () => {
  it('turns a type on, switches it and clears it when tapped again', () => {
    const income = toggleType(NO_FILTER, 'income', null);
    expect(income.type).toBe('income');
    expect(toggleType(income, 'expense', null).type).toBe('expense');
    expect(toggleType(income, 'income', null)).toEqual(NO_FILTER);
  });

  it('keeps the category only when it is of the tapped type', () => {
    const filter = { ...NO_FILTER, categoryId: 'food' };
    expect(toggleType(filter, 'expense', 'expense').categoryId).toBe('food');
    expect(toggleType(filter, 'income', 'expense').categoryId).toBeNull();
  });
});
