// First Class kit assets: writes Qt icon SVGs (from firstIcons.tsx) and a tiling
// 6-bit dither PNG into public/handset/kit/qt, and copies First Class source as .txt.
// Runs automatically before every build (see package.json prebuild).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const qt = join(root, 'public/handset/kit/qt');
mkdirSync(join(qt, 'icons'), { recursive: true });

// ---- icons ----
const src = readFileSync(join(root, 'components/dashboard/firstIcons.tsx'), 'utf8');
const names = [];
for (const line of src.split('\n')) {
  const m = line.match(/^  (\w+): (<.*>),\s*$/);
  if (!m) continue;
  const body = m[2].replace(/<\/?>/g, '');
  const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>\n`;
  writeFileSync(join(qt, 'icons', `${m[1]}.svg`), svg(body));
  writeFileSync(join(qt, 'icons', `${m[1]}_off.svg`), svg(body + '<path d="M4 20.5 20.5 4" />'));
  names.push(m[1]);
}

// ---- 8x8 Bayer dither tile (grey, alpha) ----
const B = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const raw = Buffer.alloc(8 * (1 + 8 * 2));
for (let y = 0; y < 8; y++) {
  raw[y * 17] = 0;
  for (let x = 0; x < 8; x++) { const v = B[y * 8 + x] * 4; raw[y * 17 + 1 + x * 2] = v; raw[y * 17 + 2 + x * 2] = 255; }
}
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(8, 0); ihdr.writeUInt32BE(8, 4); ihdr[8] = 8; ihdr[9] = 4;
writeFileSync(join(qt, 'dither.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));

// ---- source copies ----
const kit = join(root, 'public/handset/kit');
for (const f of ['HandsetFirst.tsx', 'firstHaptics.ts', 'firstIcons.tsx', 'firstGlobe.tsx']) copyFileSync(join(root, 'components/dashboard', f), join(kit, f + '.txt'));

writeFileSync(join(qt, 'icons.json'), JSON.stringify(names));
console.log('[first-assets]', names.length, 'icons, dither.png, source copies');
