/**
 * Promo codes. A valid code unlocks the ad-free version (the app has no ads yet; the flag is
 * saved now so it already applies when ads are added).
 *
 * Only a hash of each code is kept, so the codes do not appear as plain text in the app.
 */

/** cyrb53: a small, fast 53-bit string hash (not cryptographic). */
export function hashCode(text: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** Hashes of the codes that unlock the ad-free version. */
const AD_FREE_CODES = new Set<number>([7447659949593841]);

/** Codes are not case-sensitive and ignore spaces. */
export function normalizeCode(text: string): string {
  return text.replace(/\s/g, '').toUpperCase();
}

export function unlocksAdFree(code: string): boolean {
  const normalized = normalizeCode(code);
  return normalized !== '' && AD_FREE_CODES.has(hashCode(normalized));
}
