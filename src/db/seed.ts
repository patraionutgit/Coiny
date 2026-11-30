/** Default data for a fresh install: account groups and categories (spec section 7.10). */
import { sql } from 'drizzle-orm';

import { createGroup } from '@/repositories/accounts';
import { t, type StringKey } from '@/i18n';
import { createCategory } from '@/repositories/categories';

import { accountGroups, categories, type AccountGroupType } from './schema';
import type { AppDb } from './types';

/** A default category: its i18n key (`seed.<key>`) and its subcategories' keys. */
type CategorySeed = { key: string; emoji: string; tint: string; color: string; subs?: string[] };

export const DEFAULT_EXPENSE_CATEGORIES: CategorySeed[] = [
  {
    key: 'food',
    emoji: '🍜',
    tint: '#FFF1DC',
    color: '#F79009',
    subs: ['lunch', 'dinner', 'eatingOut', 'drinks', 'groceries'],
  },
  { key: 'social', emoji: '👫', tint: '#FCE7F6', color: '#DD2590', subs: ['friends', 'birthdays', 'dates'] },
  { key: 'pets', emoji: '🐶', tint: '#FEF7C3', color: '#CA8504' },
  {
    key: 'transport',
    emoji: '🚕',
    tint: '#E4EFFF',
    color: '#2E90FA',
    subs: ['taxi', 'fuel', 'public', 'parking'],
  },
  {
    key: 'culture',
    emoji: '🎭',
    tint: '#EFE8FF',
    color: '#7A5AF8',
    subs: ['books', 'cinema', 'concerts', 'museums'],
  },
  {
    key: 'home',
    emoji: '🏠',
    tint: '#E3F8EE',
    color: '#12B76A',
    subs: ['rent', 'utilities', 'furniture', 'cleaning'],
  },
  { key: 'clothes', emoji: '👕', tint: '#FCE7F6', color: '#EE46BC' },
  { key: 'health', emoji: '💊', tint: '#FDECEC', color: '#F04438', subs: ['pharmacy', 'doctor', 'sport'] },
  { key: 'gifts', emoji: '🎁', tint: '#EFE8FF', color: '#7A5AF8' },
  { key: 'fun', emoji: '🎬', tint: '#FEF7C3', color: '#EAAA08' },
  { key: 'subscriptions', emoji: '🔁', tint: '#E4EFFF', color: '#1570EF' },
  { key: 'other', emoji: '📦', tint: '#F2F4F7', color: '#98A2B3' },
];

export const DEFAULT_INCOME_CATEGORIES: CategorySeed[] = [
  { key: 'salary', emoji: '💼', tint: '#E3F8EE', color: '#12B76A' },
  { key: 'bonus', emoji: '🎉', tint: '#FEF7C3', color: '#EAAA08' },
  { key: 'allowance', emoji: '💸', tint: '#E4EFFF', color: '#2E90FA' },
  { key: 'refund', emoji: '↩️', tint: '#EFE8FF', color: '#7A5AF8' },
  { key: 'other', emoji: '📦', tint: '#F2F4F7', color: '#98A2B3' },
];

export const DEFAULT_GROUPS: { key: string; type: AccountGroupType }[] = [
  { key: 'group.cash', type: 'cash' },
  { key: 'group.bank', type: 'bank' },
  { key: 'group.creditCards', type: 'credit_card' },
  { key: 'group.debitCards', type: 'debit_card' },
  { key: 'group.savings', type: 'savings' },
  { key: 'group.investments', type: 'investment' },
  { key: 'group.loans', type: 'loan' },
  { key: 'group.other', type: 'other' },
];

/** A default name in the current UI language. */
export const seedName = (key: string) => t(`seed.${key}` as StringKey);

/** Ids of the seeded rows by key: "food", "food.lunch", "income:salary", and groups by type. */
export type SeedIds = { categories: Map<string, string>; groups: Map<AccountGroupType, string> };

function count(db: AppDb, table: typeof categories | typeof accountGroups): number {
  return (
    db
      .select({ n: sql<number>`count(*)` })
      .from(table)
      .get()?.n ?? 0
  );
}

/** Inserts default groups and categories once (no-op when they already exist). */
export function seedDefaults(db: AppDb): SeedIds {
  const ids: SeedIds = { categories: new Map(), groups: new Map() };

  db.transaction((tx) => {
    if (count(tx, accountGroups) === 0) {
      DEFAULT_GROUPS.forEach((g, i) =>
        ids.groups.set(g.type, createGroup(tx, { name: seedName(g.key), type: g.type, sortOrder: i })),
      );
    }
    if (count(tx, categories) === 0) {
      const insert = (kind: 'expense' | 'income', list: CategorySeed[]) =>
        list.forEach((c, i) => {
          const id = createCategory(tx, {
            kind,
            name: seedName(c.key),
            emoji: c.emoji,
            tint: c.tint,
            color: c.color,
            sortOrder: i,
          });
          ids.categories.set(kind === 'income' ? `income:${c.key}` : c.key, id);
          c.subs?.forEach((sub, j) => {
            const subId = createCategory(tx, {
              kind,
              name: seedName(`${c.key}.${sub}`),
              emoji: c.emoji,
              tint: c.tint,
              color: c.color,
              parentId: id,
              sortOrder: j,
            });
            ids.categories.set(`${c.key}.${sub}`, subId);
          });
        });
      insert('expense', DEFAULT_EXPENSE_CATEGORIES);
      insert('income', DEFAULT_INCOME_CATEGORIES);
    }
  });
  return ids;
}
