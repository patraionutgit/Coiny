import { desc, eq, sql } from 'drizzle-orm';

import { vendors, type VendorRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { cleanVendorName, matchVendors, normalizeName, topVendors } from '@/domain/vendors';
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

/** Suggestions for the Vânzător field: top 3 when empty, up to 5 matches while typing. */
export function suggestVendors(db: AppDb, query: string): VendorRow[] {
  const all = allVendors(db);
  return query.trim() ? matchVendors(query, all, 5) : topVendors(all, 3);
}

export function getVendor(db: AppDb, id: string): VendorRow | undefined {
  return db.select().from(vendors).where(eq(vendors.id, id)).get();
}
