/**
 * Category colours that never repeat: every main category of a kind gets its own clearly
 * different hue (two yellows next to each other in a chart are confusing).
 */

/** Distinct colours, in the order they are handed out. */
export const DISTINCT_COLORS = [
  '#F79009', // orange
  '#2E90FA', // blue
  '#12B76A', // green
  '#EE46BC', // pink
  '#7A5AF8', // violet
  '#F04438', // red
  '#EAAA08', // yellow
  '#06AED4', // cyan
  '#84CC16', // lime
  '#A15C07', // brown
  '#444CE7', // indigo
  '#0E9384', // teal
  '#98A2B3', // grey
  '#FDA29B', // salmon
] as const;

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0) as [number, number, number];
}

const toHex = (n: number) =>
  Math.round(Math.max(0, Math.min(255, n)))
    .toString(16)
    .padStart(2, '0');

/** Pastel tile behind the emoji (light mode): the colour mixed 86% with white. */
export function tintOf(color: string): string {
  const [r, g, b] = rgb(color);
  return `#${toHex(r + (255 - r) * 0.86)}${toHex(g + (255 - g) * 0.86)}${toHex(b + (255 - b) * 0.86)}`.toUpperCase();
}

/** Extra colours past the list: hues spread by the golden angle. */
function generated(index: number): string {
  const hue = (index * 137.508) % 360;
  const s = 0.65;
  const l = 0.5;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${toHex(f(0) * 255)}${toHex(f(8) * 255)}${toHex(f(4) * 255)}`.toUpperCase();
}

/** Which palette entry a colour is closest to (so near-identical shades count as the same). */
export function nearestSlot(color: string): number {
  const [r, g, b] = rgb(color);
  let best = 0;
  let bestDistance = Infinity;
  DISTINCT_COLORS.forEach((c, i) => {
    const [r2, g2, b2] = rgb(c);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  });
  return best;
}

/**
 * Given colours in display order, returns new colours where needed so no two are alike: the
 * first category keeps its colour, a later one that looks the same gets the next unused one.
 * `null` = keep as is.
 */
export function distinctColors(colors: readonly string[]): (string | null)[] {
  // First pass: the first category in each colour family keeps it.
  const used = new Set<number>();
  const keeps = colors.map((color) => {
    const slot = nearestSlot(color);
    if (used.has(slot)) return false;
    used.add(slot);
    return true;
  });
  // Second pass: the others get colours nobody keeps (so they never take a colour that a
  // later category already has).
  let nextGenerated = 0;
  return colors.map((_, i) => {
    if (keeps[i]) return null;
    const free = DISTINCT_COLORS.findIndex((__, slot) => !used.has(slot));
    if (free >= 0) {
      used.add(free);
      return DISTINCT_COLORS[free]!;
    }
    return generated(nextGenerated++);
  });
}
