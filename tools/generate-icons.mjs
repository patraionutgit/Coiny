// Generates Coiny's pixel-coin icons as PNG files (no dependencies).
// Run: node tools/generate-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const G = 18; // coin pixel grid
const BG = [0x6c, 0x5c, 0xe7, 255]; // brand violet
const C = {
  outline: [0x5a, 0x34, 0x08, 255],
  rimDark: [0xd9, 0x8a, 0x0b, 255],
  gold: [0xff, 0xc2, 0x1a, 255],
  light: [0xff, 0xe5, 0x80, 255],
  shine: [0xff, 0xf7, 0xd6, 255],
  glyph: [0xc0, 0x6f, 0x05, 255],
  white: [255, 255, 255, 255],
};

// "C" glyph, 6x8, drawn in the middle of the coin.
const GLYPH = ['.####.', '##..##', '##....', '##....', '##....', '##....', '##..##', '.####.'];

function coinPixel(x, y) {
  const c = (G - 1) / 2;
  const d = Math.hypot(x - c, y - c);
  const r = G / 2;
  if (d > r - 0.3) return null;
  if (d > r - 1.3) return 'outline';
  const gx = x - 6;
  const gy = y - 5;
  if (gy >= 0 && gy < 8 && gx >= 0 && gx < 6 && GLYPH[gy][gx] === '#') return 'glyph';
  if (d > r - 2.3) return x + y < G - 2 ? 'light' : 'rimDark';
  if (d > r - 3.3 && d <= r - 2.3) return x + y < G - 2 ? 'gold' : 'gold';
  if ((x === 4 && (y === 6 || y === 7)) || (x === 5 && y === 5)) return 'shine';
  return 'gold';
}

/** size: output px; coinFrac: share of the canvas the coin spans; bg: RGBA or null. */
function render(size, coinFrac, bg, mono = false) {
  const px = Math.floor((size * coinFrac) / G);
  const off = Math.floor((size - px * G) / 2);
  const data = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = Math.floor((x - off) / px);
      const gy = Math.floor((y - off) / px);
      const inside = x >= off && y >= off && gx < G && gy < G;
      const kind = inside ? coinPixel(gx, gy) : null;
      const color = kind ? (mono ? C.white : C[kind]) : bg ?? [0, 0, 0, 0];
      data.set(color, (y * size + x) * 4);
    }
  }
  return png(size, size, data);
}

function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (type, body) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(body.length);
    const td = Buffer.concat([Buffer.from(type), body]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c;
}

const out = new URL('../assets/images/', import.meta.url);
const write = (name, buf) => writeFileSync(new URL(name, out), buf);
write('icon.png', render(1024, 0.72, BG));
write('android-icon-foreground.png', render(1024, 0.5, null));
write('android-icon-background.png', render(1024, 0, BG));
write('android-icon-monochrome.png', render(1024, 0.5, null, true));
write('splash-icon.png', render(512, 0.9, null));
write('favicon.png', render(48, 0.9, null));
console.log('Icons written to assets/images');
