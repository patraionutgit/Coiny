/** Vendor (Vânzător) name matching: case- and diacritics-insensitive. */

export type VendorLike = { name: string; useCount: number; lastUsedAt?: string | null };

/** "Mega Image" → "mega image", "Ștefan" → "stefan". */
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

/** Up to `limit` matches: prefix matches first, then substring matches, each by use count. */
export function matchVendors<T extends VendorLike>(query: string, vendors: readonly T[], limit = 5): T[] {
  const q = normalizeName(query);
  if (!q) return topVendors(vendors, limit);
  const prefix: T[] = [];
  const inner: T[] = [];
  for (const v of vendors) {
    const n = normalizeName(v.name);
    if (n.startsWith(q)) prefix.push(v);
    else if (n.includes(q)) inner.push(v);
  }
  return [...prefix.sort(byUse), ...inner.sort(byUse)].slice(0, limit);
}
