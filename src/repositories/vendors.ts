import { and, count, desc, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';

import { categories, transactions, vendors, type VendorRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import {
  affinityFrom,
  cleanVendorName,
  matchVendors,
  normalizeName,
  topVendors,
  vendorsForCategory,
  type CategoryAffinity,
} from '@/domain/vendors';
import { newId, nowUtc } from '@/utils/id';

/**
 * Records one use of a vendor name: creates it on first use (keeping that casing),
 * otherwise increments use_count. Returns the vendor id, or null for an empty name.
 */
export function recordVendorUse(db: AppDb, name: string, categoryId: string | null): string | null {
  const clean = cleanVendorName(name);
  if (!clean) return null;
  const key = normalizeName(clean);
  const now = nowUtc();
  const existing = db.select().from(vendors).where(eq(vendors.normalizedName, key)).get();
  if (existing) {
    db.update(vendors)
      .set({
        useCount: sql`${vendors.useCount} + 1`,
        lastUsedAt: now,
        lastCategoryId: categoryId ?? existing.lastCategoryId,
      })
      .where(eq(vendors.id, existing.id))
      .run();
    return existing.id;
  }
  const id = newId();
  db.insert(vendors)
    .values({
      id,
      name: clean,
      normalizedName: key,
      lastCategoryId: categoryId,
      useCount: 1,
      lastUsedAt: now,
    })
    .run();
  return id;
}

function allVendors(db: AppDb): VendorRow[] {
  return db.select().from(vendors).orderBy(desc(vendors.useCount)).all();
}

/**
 * The chosen category's family: a main category with its subcategories, or a subcategory
 * with its parent and siblings. `chosen` is the category itself plus, for a main
 * category, its subcategories.
 */
function categoryFamily(db: AppDb, categoryId: string): { chosen: Set<string>; family: string[] } {
  const cat = db.select().from(categories).where(eq(categories.id, categoryId)).get();
  if (!cat) return { chosen: new Set(), family: [] };
  const root = cat.parentId ?? cat.id;
  const family = db
    .select({ id: categories.id })
    .from(categories)
    .where(or(eq(categories.id, root), eq(categories.parentId, root)))
    .all()
    .map((c) => c.id);
  const chosen = cat.parentId ? new Set([cat.id]) : new Set(family);
  return { chosen, family };
}

/** How strongly each vendor belongs to the category, from non-deleted transactions. */
export function categoryAffinity(db: AppDb, categoryId: string): CategoryAffinity {
  const { chosen, family } = categoryFamily(db, categoryId);
  if (family.length === 0) return new Map();
  const uses = db
    .select({ vendorId: transactions.vendorId, categoryId: transactions.categoryId, count: count() })
    .from(transactions)
    .where(
      and(
        isNull(transactions.deletedAt),
        isNotNull(transactions.vendorId),
        inArray(transactions.categoryId, family),
      ),
    )
    .groupBy(transactions.vendorId, transactions.categoryId)
    .all()
    .flatMap((u) =>
      u.vendorId && u.categoryId ? [{ ...u, vendorId: u.vendorId, categoryId: u.categoryId }] : [],
    );
  return affinityFrom(uses, chosen);
}

/**
 * Suggestions for the Vânzător field. The category comes first and suggests the vendor:
 * with a category chosen, the empty field shows the vendors used with it (none if it has no
 * history); without one, the overall top 3. While typing, up to 5 matches, the category's
 * vendors first.
 */
export function suggestVendors(db: AppDb, query: string, categoryId: string | null = null): VendorRow[] {
  const all = allVendors(db);
  const affinity = categoryId ? categoryAffinity(db, categoryId) : new Map<string, number>();
  if (query.trim()) return matchVendors(query, all, 5, affinity);
  return categoryId ? vendorsForCategory(all, affinity, 3) : topVendors(all, 3);
}

export function getVendor(db: AppDb, id: string): VendorRow | undefined {
  return db.select().from(vendors).where(eq(vendors.id, id)).get();
}
