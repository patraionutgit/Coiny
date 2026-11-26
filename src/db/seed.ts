/** Default data for a fresh install: account groups and categories (spec section 7.10). */
import { sql } from 'drizzle-orm';

import { createGroup } from '@/repositories/accounts';
import { createCategory } from '@/repositories/categories';

import { accountGroups, categories, type AccountGroupType } from './schema';
import type { AppDb } from './types';

type CategorySeed = { name: string; emoji: string; tint: string; color: string; subs?: string[] };

export const DEFAULT_EXPENSE_CATEGORIES: CategorySeed[] = [
  {
    name: 'Mâncare',
    emoji: '🍜',
    tint: '#FFF1DC',
    color: '#F79009',
    subs: ['Prânz', 'Cină', 'În oraș', 'Băuturi', 'Cumpărături'],
  },
  {
    name: 'Viață socială',
    emoji: '👫',
    tint: '#FCE7F6',
    color: '#DD2590',
    subs: ['Ieșiri cu prietenii', 'Aniversări', 'Întâlniri'],
  },
  { name: 'Animale', emoji: '🐶', tint: '#FEF7C3', color: '#CA8504' },
  {
    name: 'Transport',
    emoji: '🚕',
    tint: '#E4EFFF',
    color: '#2E90FA',
    subs: ['Taxi / Bolt', 'Combustibil', 'Transport public', 'Parcare'],
  },
  {
    name: 'Cultură',
    emoji: '🎭',
    tint: '#EFE8FF',
    color: '#7A5AF8',
    subs: ['Cărți', 'Cinema', 'Concerte', 'Muzee'],
  },
  {
    name: 'Casă',
    emoji: '🏠',
    tint: '#E3F8EE',
    color: '#12B76A',
    subs: ['Chirie', 'Utilități', 'Mobilier', 'Curățenie'],
  },
  { name: 'Haine', emoji: '👕', tint: '#FCE7F6', color: '#EE46BC' },
  { name: 'Sănătate', emoji: '💊', tint: '#FDECEC', color: '#F04438', subs: ['Farmacie', 'Medic', 'Sport'] },
  { name: 'Cadouri', emoji: '🎁', tint: '#EFE8FF', color: '#7A5AF8' },
  { name: 'Distracție', emoji: '🎬', tint: '#FEF7C3', color: '#EAAA08' },
  { name: 'Abonamente', emoji: '🔁', tint: '#E4EFFF', color: '#1570EF' },
  { name: 'Altele', emoji: '📦', tint: '#F2F4F7', color: '#98A2B3' },
];

export const DEFAULT_INCOME_CATEGORIES: CategorySeed[] = [
  { name: 'Salariu', emoji: '💼', tint: '#E3F8EE', color: '#12B76A' },
  { name: 'Bonus', emoji: '🎉', tint: '#FEF7C3', color: '#EAAA08' },
  { name: 'Alocație', emoji: '💸', tint: '#E4EFFF', color: '#2E90FA' },
  { name: 'Rambursare', emoji: '↩️', tint: '#EFE8FF', color: '#7A5AF8' },
  { name: 'Altele', emoji: '📦', tint: '#F2F4F7', color: '#98A2B3' },
];

export const DEFAULT_GROUPS: { name: string; type: AccountGroupType }[] = [
  { name: 'Numerar', type: 'cash' },
  { name: 'Bancă', type: 'bank' },
  { name: 'Carduri de credit', type: 'credit_card' },
  { name: 'Carduri de debit', type: 'debit_card' },
  { name: 'Economii', type: 'savings' },
  { name: 'Investiții', type: 'investment' },
  { name: 'Credite', type: 'loan' },
  { name: 'Altele', type: 'other' },
];

/** Ids of the seeded rows by name: "Mâncare", "Mâncare › Prânz", "income:Salariu", group names. */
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
      DEFAULT_GROUPS.forEach((g, i) => ids.groups.set(g.type, createGroup(tx, { ...g, sortOrder: i })));
    }
    if (count(tx, categories) === 0) {
      const insert = (kind: 'expense' | 'income', list: CategorySeed[]) =>
        list.forEach((c, i) => {
          const id = createCategory(tx, {
            kind,
            name: c.name,
            emoji: c.emoji,
            tint: c.tint,
            color: c.color,
            sortOrder: i,
          });
          ids.categories.set(kind === 'income' ? `income:${c.name}` : c.name, id);
          c.subs?.forEach((sub, j) => {
            const subId = createCategory(tx, {
              kind,
              name: sub,
              emoji: c.emoji,
              tint: c.tint,
              color: c.color,
              parentId: id,
              sortOrder: j,
            });
            ids.categories.set(`${c.name} › ${sub}`, subId);
          });
        });
      insert('expense', DEFAULT_EXPENSE_CATEGORIES);
      insert('income', DEFAULT_INCOME_CATEGORIES);
    }
  });
  return ids;
}
