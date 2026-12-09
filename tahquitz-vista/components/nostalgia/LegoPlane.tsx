'use client';
// Brick-built 1970s Lufthansa 727 (after LEGO set 1560), drawn as SVG bricks.
// `progress` 0→1 places the bricks one by one: bottom row first, from the tail forward.
// Each brick drops in with a little spring when it appears.
import s from './nostalgia.module.css';

// one char = one 1×1 brick (with a stud on top when nothing sits above it)
const ROWS = [
  'TT.........................',
  'TTT........................',
  'TYTT.......................',
  'TTTTGG.....................',
  'CCCCCCCCCCCCCCCCCCCCCCCC...',
  'CNNNNNNNNNNNNNNNNNNNNNNNCC.',
  'CCCCCCCCCCCCCCCCCCCCCCCCCCC',
  '.GGGGGGGGGGGGGGGGGGGGGGGGG.',
  '.......GGGGGGGGGGG.........',
  '........K.........K........',
];
export const COL: Record<string, string> = { T: '#1d6f86', Y: '#ffad00', C: '#f3ead2', N: '#0a1f5c', G: '#a9b0b4', K: '#222' };
export const U = 10;
export const VB = { x: -4, y: -8, w: 27 * U + 8, h: ROWS.length * U + 12 };

export type Brick = { x: number; y: number; c: string; stud: boolean; r: number; col: number };
export const BRICKS: Brick[] = (() => {
  const out: Brick[] = [];
  for (let r = ROWS.length - 1; r >= 0; r--) {
    const row = ROWS[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c]; if (ch === '.') continue;
      const above = r > 0 ? ROWS[r - 1][c] : '.';
      out.push({ x: c * U, y: r * U, c: COL[ch], stud: !above || above === '.', r, col: c });
    }
  }
  return out;
})();
export const BRICK_COUNT = BRICKS.length;

// the kit's sub-assemblies, like the numbered bags in the box
const REGIONS: [string, number, number, number, number][] = [
  ['Landing gear', 9, 9, 0, 26], ['Wing', 8, 8, 0, 26], ['Belly', 7, 7, 0, 26],
  ['Rear fuselage', 4, 6, 0, 8], ['Mid fuselage', 4, 6, 9, 17], ['Nose & cockpit', 4, 6, 18, 26],
  ['Engine', 3, 3, 4, 5], ['Tail fin', 0, 3, 0, 3],
];
export type Piece = { name: string; bricks: Brick[]; x0: number; y0: number; w: number; h: number };
export const PIECES: Piece[] = REGIONS.map(([name, r0, r1, c0, c1]) => {
  const bricks = BRICKS.filter(b => b.r >= r0 && b.r <= r1 && b.col >= c0 && b.col <= c1);
  const x0 = Math.min(...bricks.map(b => b.x)), y0 = Math.min(...bricks.map(b => b.y)) - 3;
  return { name, bricks, x0, y0, w: Math.max(...bricks.map(b => b.x)) + U - x0, h: Math.max(...bricks.map(b => b.y)) + U - y0 };
});

export function BrickG({ b, dx = 0, dy = 0 }: { b: Brick; dx?: number; dy?: number }) {
  return (<g>
    <rect x={b.x + 0.4 - dx} y={b.y + 0.4 - dy} width={U - 0.8} height={U - 0.8} rx="1.2" fill={b.c} stroke="rgba(0,0,0,.25)" strokeWidth=".6" />
    {b.stud && <rect x={b.x + 2.5 - dx} y={b.y - 2.2 - dy} width={U - 5} height={2.6} rx=".8" fill={b.c} stroke="rgba(0,0,0,.25)" strokeWidth=".5" />}
  </g>);
}

export default function LegoPlane({ progress, className }: { progress: number; className?: string }) {
  const n = Math.round(Math.max(0, Math.min(1, progress)) * BRICKS.length);
  return (
    <svg viewBox={`-4 -8 ${27 * U + 8} ${ROWS.length * U + 12}`} className={`${s.lego} ${className ?? ''}`} aria-label="Brick-built Lufthansa 727">
      {BRICKS.map((b, i) => (
        <g key={i} className={`${s.brick} ${i < n ? s.brickOn : ''}`} style={{ transitionDelay: `${(i % 6) * 12}ms` }}>
          <rect x={b.x + 0.4} y={b.y + 0.4} width={U - 0.8} height={U - 0.8} rx="1.2" fill={b.c} stroke="rgba(0,0,0,.25)" strokeWidth=".6" />
          {b.stud && <rect x={b.x + 2.5} y={b.y - 2.2} width={U - 5} height={2.6} rx=".8" fill={b.c} stroke="rgba(0,0,0,.25)" strokeWidth=".5" />}
        </g>
      ))}
    </svg>
  );
}
