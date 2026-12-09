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
const COL: Record<string, string> = { T: '#1d6f86', Y: '#ffad00', C: '#f3ead2', N: '#0a1f5c', G: '#a9b0b4', K: '#222' };
const U = 10;

type Brick = { x: number; y: number; c: string; stud: boolean };
const BRICKS: Brick[] = (() => {
  const out: Brick[] = [];
  for (let r = ROWS.length - 1; r >= 0; r--) {
    const row = ROWS[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c]; if (ch === '.') continue;
      const above = r > 0 ? ROWS[r - 1][c] : '.';
      out.push({ x: c * U, y: r * U, c: COL[ch], stud: !above || above === '.' });
    }
  }
  return out;
})();
export const BRICK_COUNT = BRICKS.length;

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
