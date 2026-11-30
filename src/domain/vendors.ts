/** Vendor name matching: case- and diacritics-insensitive. */

export type VendorLike = { name: string; useCount: number; lastUsedAt?: string | null };

/** Lower-cases and strips diacritics: "Mega Image" → "mega image", "Ștefan" → "stefan". */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Trims and collapses inner whitespace, keeping the user's casing. */
export function cleanVendorName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

const byUse = (a: VendorLike, b: VendorLike) =>
  b.useCount - a.useCount ||
  (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '') ||
  a.name.localeCompare(b.name);

/** Most used vendors (the suggestion chips shown while the field is empty). */
export function topVendors<T extends VendorLike>(vendors: readonly T[], limit = 3): T[] {
  return [...vendors].sort(byUse).slice(0, limit);
}

/** Vendor id → how strongly it belongs to the chosen category (0 = never used with it). */
export type CategoryAffinity = ReadonlyMap<string, number>;

/**
 * Affinity from past transactions: uses with the chosen category weigh 1000,
 * uses elsewhere in the same family (parent, siblings, children) weigh 1.
 */
export function affinityFrom(
  uses: readonly { vendorId: string; categoryId: string; count: number }[],
  chosen: ReadonlySet<string>,
): CategoryAffinity {
  const scores = new Map<string, number>();
  for (const u of uses) {
    const weight = chosen.has(u.categoryId) ? 1000 : 1;
    scores.set(u.vendorId, (scores.get(u.vendorId) ?? 0) + u.count * weight);
  }
  return scores;
}

const byAffinity =
  (affinity: CategoryAffinity) =>
  <T extends VendorLike & { id: string }>(a: T, b: T) =>
    (affinity.get(b.id) ?? 0) - (affinity.get(a.id) ?? 0) || byUse(a, b);

/** Vendors used with the chosen category (or its family), strongest first. Empty if none. */
export function vendorsForCategory<T extends VendorLike & { id: string }>(
  vendors: readonly T[],
  affinity: CategoryAffinity,
  limit = 3,
): T[] {
  return vendors
    .filter((v) => (affinity.get(v.id) ?? 0) > 0)
    .sort(byAffinity(affinity))
    .slice(0, limit);
}

/**
 * Up to `limit` matches: prefix matches first, then substring matches.
 * Within each group, vendors used with the chosen category come first, then by use count.
 */
export function matchVendors<T extends VendorLike & { id: string }>(
  query: string,
  vendors: readonly T[],
  limit = 5,
  affinity: CategoryAffinity = new Map(),
): T[] {
  const q = normalizeName(query);
  if (!q) return topVendors(vendors, limit);
  const order = byAffinity(affinity);
  const prefix: T[] = [];
  const inner: T[] = [];
  for (const v of vendors) {
    const n = normalizeName(v.name);
    if (n.startsWith(q)) prefix.push(v);
    else if (n.includes(q)) inner.push(v);
  }
  return [...prefix.sort(order), ...inner.sort(order)].slice(0, limit);
}
