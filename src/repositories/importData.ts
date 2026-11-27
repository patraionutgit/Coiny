import { and, eq, isNull } from 'drizzle-orm';

import { accounts, categories, recurringRules, transactions, type CategoryKind } from '@/db/schema';
import type { AppDb } from '@/db/types';
import type { LocalDate } from '@/domain/dates';
import type { ImportedCategory, ImportedTransaction } from '@/domain/moneyManagerImport';
import { normalizeName } from '@/domain/vendors';
import { nowUtc } from '@/utils/id';

import { createAccount, listAccountsWithBalances, listGroups } from './accounts';
import { createCategory, ensureDistinctCategoryColors } from './categories';
import { insertTransaction } from './transactions';

/** Category colours for imported categories (pastel tile + strong colour), in turn. */
export const CATEGORY_PALETTE: readonly { tint: string; color: string }[] = [
  { tint: '#FFF1DC', color: '#F79009' },
  { tint: '#FCE7F6', color: '#DD2590' },
  { tint: '#E4EFFF', color: '#2E90FA' },
  { tint: '#EFE8FF', color: '#7A5AF8' },
  { tint: '#E3F8EE', color: '#12B76A' },
  { tint: '#FDECEC', color: '#F04438' },
  { tint: '#FEF7C3', color: '#EAAA08' },
  { tint: '#E0F2FE', color: '#0BA5EC' },
  { tint: '#FCE7F6', color: '#EE46BC' },
  { tint: '#F2F4F7', color: '#98A2B3' },
];

/** Account in the file → an existing account id, or null to create a new one with that name. */
export type AccountMapping = Record<string, string | null>;

export type ImportPlan = {
  count: number;
  expenses: number;
  incomes: number;
  transfers: number;
  first: LocalDate | null;
  last: LocalDate | null;
  /** Dated after today (e.g. future installments the old app had already written). */
  future: number;
  /** Accounts named in the file with the suggested mapping (same name → that account). */
  accounts: { name: string; count: number; suggested: string | null }[];
  /** Categories (main and sub) that do not exist yet. */
  newCategories: number;
};

const key = (kind: CategoryKind, name: string, parentId: string | null) =>
  `${kind}|${parentId ?? ''}|${normalizeName(name)}`;

function liveCategories(db: AppDb) {
  return db.select().from(categories).where(isNull(categories.deletedAt)).all();
}

type CategorizedRow = ImportedTransaction & { type: 'expense' | 'income'; category: ImportedCategory };

/** Expenses and incomes (transfers have no category). */
const categorized = (rows: readonly ImportedTransaction[]) =>
  rows.filter((r): r is CategorizedRow => r.type !== 'transfer' && r.category !== null);

/** Every account a row names (source, and destination for transfers). */
const accountNames = (r: ImportedTransaction) => (r.toAccount ? [r.account, r.toAccount] : [r.account]);

/** What an import of `rows` would do, for the preview. */
export function planImport(db: AppDb, rows: readonly ImportedTransaction[], today: LocalDate): ImportPlan {
  const existingAccounts = listAccountsWithBalances(db);
  const counts = new Map<string, number>();
  for (const r of rows) for (const name of accountNames(r)) counts.set(name, (counts.get(name) ?? 0) + 1);

  const cats = liveCategories(db);
  const mainByKey = new Map(cats.filter((c) => !c.parentId).map((c) => [key(c.kind, c.name, null), c]));
  const subKeys = new Set(cats.filter((c) => c.parentId).map((c) => key(c.kind, c.name, c.parentId)));
  const newCats = new Set<string>();
  for (const r of categorized(rows)) {
    const main = mainByKey.get(key(r.type, r.category.name, null));
    if (!main) newCats.add(key(r.type, r.category.name, null));
    if (r.subcategory) {
      const subKey = main
        ? key(r.type, r.subcategory, main.id)
        : `${key(r.type, r.category.name, null)}>${normalizeName(r.subcategory)}`;
      if (!main || !subKeys.has(subKey)) newCats.add(subKey);
    }
  }

  const dates = rows.map((r) => r.occurredAt.slice(0, 10)).sort();
  return {
    count: rows.length,
    expenses: rows.filter((r) => r.type === 'expense').length,
    incomes: rows.filter((r) => r.type === 'income').length,
    transfers: rows.filter((r) => r.type === 'transfer').length,
    first: dates[0] ?? null,
    last: dates.at(-1) ?? null,
    future: dates.filter((d) => d > today).length,
    accounts: [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({
        name,
        count,
        suggested: existingAccounts.find((a) => normalizeName(a.name) === normalizeName(name))?.id ?? null,
      })),
    newCategories: newCats.size,
  };
}

export type ImportOptions = {
  accountMapping: AccountMapping;
  /**
   * Make the category list match the file: categories (and subcategories) the file does not use
   * are archived (their past transactions keep them), the file's ones are ordered by use.
   */
  replaceCategories: boolean;
};

export type ImportResult = {
  imported: number;
  duplicates: number;
  accountsCreated: number;
  categoriesCreated: number;
  categoriesArchived: number;
};

/**
 * Imports the rows in one database transaction. Rows identical to an existing transaction
 * (same time, type, amount, account, category and note) are skipped, so importing the same file
 * twice adds nothing.
 */
export function runImport(
  db: AppDb,
  rows: readonly ImportedTransaction[],
  options: ImportOptions,
): ImportResult {
  const result: ImportResult = {
    imported: 0,
    duplicates: 0,
    accountsCreated: 0,
    categoriesCreated: 0,
    categoriesArchived: 0,
  };
  db.transaction((tx) => {
    // Accounts.
    const bankGroup = listGroups(tx).find((g) => g.type === 'bank') ?? listGroups(tx)[0];
    const accountIds = new Map<string, string>();
    for (const name of new Set(rows.flatMap(accountNames))) {
      const mapped = options.accountMapping[name];
      if (mapped) accountIds.set(name, mapped);
      else if (bankGroup) {
        accountIds.set(
          name,
          createAccount(tx, { groupId: bankGroup.id, name, emoji: '💳', initialBalance: 0 }),
        );
        result.accountsCreated++;
      }
    }

    // Categories, most used first.
    const cats = liveCategories(tx);
    const byKey = new Map(cats.map((c) => [key(c.kind, c.name, c.parentId), c.id]));
    const usage = new Map<string, number>();
    const withCategory = categorized(rows);
    for (const r of withCategory)
      usage.set(key(r.type, r.category.name, null), (usage.get(key(r.type, r.category.name, null)) ?? 0) + 1);
    const mains = [
      ...new Map(withCategory.map((r) => [key(r.type, r.category.name, null), r])).values(),
    ].sort(
      (a, b) =>
        (usage.get(key(b.type, b.category.name, null)) ?? 0) -
        (usage.get(key(a.type, a.category.name, null)) ?? 0),
    );
    const used = new Set<string>();
    mains.forEach((r, index) => {
      const k = key(r.type, r.category.name, null);
      const colors = CATEGORY_PALETTE[index % CATEGORY_PALETTE.length]!;
      let id = byKey.get(k);
      if (!id) {
        id = createCategory(tx, {
          kind: r.type,
          name: r.category.name,
          emoji: r.category.emoji,
          ...colors,
          sortOrder: index,
        });
        byKey.set(k, id);
        result.categoriesCreated++;
      } else if (options.replaceCategories) {
        tx.update(categories)
          .set({ emoji: r.category.emoji, sortOrder: index, archived: false, updatedAt: nowUtc() })
          .where(eq(categories.id, id))
          .run();
      }
      used.add(id);
    });
    const parentColors = new Map(liveCategories(tx).map((c) => [c.id, c]));
    const subId = (r: CategorizedRow, parentId: string): string => {
      const k = key(r.type, r.subcategory ?? '', parentId);
      let id = byKey.get(k);
      if (!id) {
        const parent = parentColors.get(parentId);
        id = createCategory(tx, {
          kind: r.type,
          name: r.subcategory ?? '',
          emoji: parent?.emoji ?? r.category.emoji,
          parentId,
          tint: parent?.tint,
          color: parent?.color,
        });
        byKey.set(k, id);
        result.categoriesCreated++;
      }
      used.add(id);
      return id;
    };

    // Transactions, skipping exact duplicates.
    const existing = new Set(
      tx
        .select()
        .from(transactions)
        .where(isNull(transactions.deletedAt))
        .all()
        .map((t) =>
          [
            t.occurredAt,
            t.type,
            t.amount,
            t.accountId,
            t.toAccountId ?? '',
            t.categoryId ?? '',
            t.note ?? '',
          ].join('|'),
        ),
    );
    const add = (fingerprint: string, insert: () => void) => {
      if (existing.has(fingerprint)) {
        result.duplicates++;
        return;
      }
      existing.add(fingerprint);
      insert();
      result.imported++;
    };
    for (const r of rows) {
      const accountId = accountIds.get(r.account);
      if (!accountId) continue;
      if (r.type === 'transfer') {
        const toAccountId = r.toAccount ? accountIds.get(r.toAccount) : undefined;
        if (!toAccountId || toAccountId === accountId) continue;
        add([r.occurredAt, r.type, r.amount, accountId, toAccountId, '', r.note ?? ''].join('|'), () =>
          insertTransaction(tx, {
            type: 'transfer',
            amount: r.amount,
            accountId,
            toAccountId,
            fee: r.fee ?? 0,
            note: r.note,
            occurredAt: r.occurredAt,
          }),
        );
        continue;
      }
      if (!r.category) continue;
      const row = r as CategorizedRow;
      const parentId = byKey.get(key(row.type, row.category.name, null));
      if (!parentId) continue;
      const categoryId = row.subcategory ? subId(row, parentId) : parentId;
      add([r.occurredAt, r.type, r.amount, accountId, '', categoryId, r.note ?? ''].join('|'), () =>
        insertTransaction(tx, {
          type: row.type,
          amount: r.amount,
          accountId,
          categoryId,
          vendorName: r.vendor ?? null,
          note: r.note,
          occurredAt: r.occurredAt,
        }),
      );
    }

    // Make the list match the file: archive what neither the file nor the user's own
    // transactions or recurring payments use (a category in use stays visible).
    if (options.replaceCategories) {
      const inUse = new Set<string>();
      for (const t of tx
        .select({ categoryId: transactions.categoryId })
        .from(transactions)
        .where(isNull(transactions.deletedAt))
        .all())
        if (t.categoryId) inUse.add(t.categoryId);
      for (const r of tx.select().from(recurringRules).where(eq(recurringRules.active, true)).all()) {
        try {
          const categoryId = (JSON.parse(r.templateJson) as { categoryId?: string | null }).categoryId;
          if (categoryId) inUse.add(categoryId);
        } catch {
          // Unreadable template: nothing to keep.
        }
      }
      const all = liveCategories(tx);
      // A parent stays visible when one of its subcategories is in use.
      for (const c of all) if (c.parentId && inUse.has(c.id)) inUse.add(c.parentId);
      for (const c of all) {
        if (c.archived || used.has(c.id) || inUse.has(c.id)) continue;
        tx.update(categories)
          .set({ archived: true, updatedAt: nowUtc() })
          .where(eq(categories.id, c.id))
          .run();
        result.categoriesArchived++;
      }
    }
    ensureDistinctCategoryColors(tx);
  });
  return result;
}

/** Accounts that are live (for the mapping chips). */
export function importTargetAccounts(db: AppDb) {
  return db
    .select({ id: accounts.id, name: accounts.name, emoji: accounts.emoji })
    .from(accounts)
    .where(and(isNull(accounts.deletedAt), eq(accounts.hidden, false)))
    .all();
}
