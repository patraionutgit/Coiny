import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import { categories, transactions, type CategoryKind, type CategoryRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { distinctColors, tintOf } from '@/domain/colors';
import { newId, nowUtc } from '@/utils/id';

export type CategoryNode = CategoryRow & { children: CategoryRow[] };

export type NewCategory = {
  kind: CategoryKind;
  name: string;
  emoji: string;
  parentId?: string | null;
  tint?: string;
  color?: string;
  sortOrder?: number;
};

export function createCategory(db: AppDb, input: NewCategory): string {
  const id = newId();
  db.insert(categories)
    .values({ id, ...input })
    .run();
  return id;
}

export function updateCategory(db: AppDb, id: string, patch: Partial<NewCategory>): void {
  db.update(categories)
    .set({ ...patch, updatedAt: nowUtc() })
    .where(eq(categories.id, id))
    .run();
}

export function getCategory(db: AppDb, id: string): CategoryRow | undefined {
  return db.select().from(categories).where(eq(categories.id, id)).get();
}

/** Top-level categories of a kind with their (non-archived) subcategories, in display order. */
export function listCategoryTree(db: AppDb, kind: CategoryKind, includeArchived = false): CategoryNode[] {
  const rows = db
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.kind, kind),
        isNull(categories.deletedAt),
        includeArchived ? undefined : eq(categories.archived, false),
      ),
    )
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .all();
  const roots = rows.filter((c) => !c.parentId).map((c) => ({ ...c, children: [] as CategoryRow[] }));
  const byId = new Map(roots.map((r) => [r.id, r]));
  for (const c of rows) if (c.parentId) byId.get(c.parentId)?.children.push(c);
  return roots;
}

/** Saves a new display order for siblings. */
export function reorderCategories(db: AppDb, orderedIds: readonly string[]): void {
  db.transaction((tx) => {
    orderedIds.forEach((id, index) => {
      tx.update(categories).set({ sortOrder: index, updatedAt: nowUtc() }).where(eq(categories.id, id)).run();
    });
  });
}

/** Archives a category that has transactions; deletes it otherwise. Returns what happened. */
export function removeCategory(db: AppDb, id: string): 'archived' | 'deleted' {
  const used = db
    .select({ n: sql<number>`count(*)` })
    .from(transactions)
    .where(eq(transactions.categoryId, id))
    .get();
  if ((used?.n ?? 0) > 0) {
    db.update(categories).set({ archived: true, updatedAt: nowUtc() }).where(eq(categories.id, id)).run();
    return 'archived';
  }
  db.update(categories).set({ deletedAt: nowUtc() }).where(eq(categories.id, id)).run();
  return 'deleted';
}

/**
 * Gives every main category of a kind its own colour (subcategories follow their parent).
 * Run on start and after imports; categories keep their colour unless it clashes.
 */
export function ensureDistinctCategoryColors(db: AppDb, keepId?: string): number {
  let changed = 0;
  for (const kind of ['expense', 'income'] as const) {
    // The category the user just coloured keeps its choice; another one using it moves.
    const tree = listCategoryTree(db, kind);
    const mains = [...tree.filter((c) => c.id === keepId), ...tree.filter((c) => c.id !== keepId)];
    const next = distinctColors(mains.map((c) => c.color));
    mains.forEach((c, i) => {
      const color = next[i];
      if (!color) return;
      const tint = tintOf(color);
      db.update(categories).set({ color, tint, updatedAt: nowUtc() }).where(eq(categories.id, c.id)).run();
      for (const sub of c.children)
        db.update(categories)
          .set({ color, tint, updatedAt: nowUtc() })
          .where(eq(categories.id, sub.id))
          .run();
      changed++;
    });
  }
  return changed;
}
