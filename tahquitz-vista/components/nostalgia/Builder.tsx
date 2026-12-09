'use client';
// Build the 727 yourself: the kit's eight sub-assemblies lie in the tray; drag each onto the faint outline.
// Drop it near its spot and it clicks home (with a buzz). Generous snapping — hands of every age welcome.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import s from './nostalgia.module.css';
import { BRICKS, PIECES, BrickG, U, VB } from './LegoPlane';

const buzz = (p: number | number[] = 8) => { try { navigator.vibrate?.(p as any); } catch {} };
const TRAY = [3, 7, 1, 5, 0, 6, 4, 2]; // a tumbled-out-of-the-box order
const SNAP = 26; // svg units

type Drag = { i: number; gx: number; gy: number; x: number; y: number };

export default function Builder({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [placed, setPlaced] = useState<number[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [miss, setMiss] = useState<number | null>(null);
  const [misses, setMisses] = useState<Record<number, number>>({}); // the outline only lights up after two wrong tries
  const [k, setK] = useState(1);
  const board = useRef<SVGSVGElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const done = placed.length === PIECES.length;

  useEffect(() => { const m = () => board.current && setK(board.current.getBoundingClientRect().width / VB.w); m(); window.addEventListener('resize', m); return () => window.removeEventListener('resize', m); }, []);
  useEffect(() => { if (done) { buzz([20, 60, 20, 60, 40]); onDone(); } }, [done]); // eslint-disable-line

  useEffect(() => {
    if (!drag) return;
    const mv = (e: PointerEvent) => setDrag(d => d && { ...d, x: e.clientX, y: e.clientY });
    const up = (e: PointerEvent) => {
      const r = board.current!.getBoundingClientRect(); const p = PIECES[drag.i];
      const sx = (e.clientX - drag.gx - r.left) / k + VB.x, sy = (e.clientY - drag.gy - r.top) / k + VB.y;
      if (Math.hypot(sx - p.x0, sy - p.y0) < SNAP) { setPlaced(pl => [...pl, drag.i]); buzz([6, 20, 14]); }
      else { setMiss(drag.i); setMisses(m => ({ ...m, [drag.i]: (m[drag.i] ?? 0) + 1 })); buzz(4); setTimeout(() => setMiss(null), 500); }
      setDrag(null);
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up, { once: true });
    return () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
  }, [drag?.i, k]); // eslint-disable-line

  const host = typeof document !== 'undefined' ? document.getElementById('nost-screen') : null;
  if (!host) return null;
  const rr = root.current?.getBoundingClientRect();
  return createPortal(
    <div ref={root} className={s.builder} onPointerDown={e => e.stopPropagation()}>
      <header className={s.builderHead}>
        <div><span className={s.label}>kit 1560 · build it yourself</span><h3>{done ? 'Wunderbar. She’s ready.' : `${placed.length} of ${PIECES.length} assemblies`}</h3></div>
        <button className={s.paperBtn} onClick={onClose}>{done ? 'Done' : 'Later'}</button>
      </header>
      <div className={`${s.tile} ${s.boardTile} ${done ? s.boardDone : ''}`} style={{ ['--rot' as any]: '0deg' }}>
        <svg ref={board} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} className={s.board}>
          {BRICKS.map((b, i) => <rect key={i} x={b.x + 1} y={b.y + 1} width={U - 2} height={U - 2} rx="1.2" className={s.ghost} />)}
          {drag && (misses[drag.i] ?? 0) >= 2 && (() => { const p = PIECES[drag.i]; return <rect x={p.x0 - 2} y={p.y0 - 2} width={p.w + 4} height={p.h + 4} rx="3" className={s.target} />; })()}
          {placed.map(i => <g key={i} className={s.snapped}>{PIECES[i].bricks.map((b, j) => <BrickG key={j} b={b} />)}</g>)}
        </svg>
        {done && <span className={s.builtStamp}>LH · 1972</span>}
      </div>
      <p className={s.hand}>{done ? 'The wings pin is on your corkboard.' : drag ? ((misses[drag.i] ?? 0) >= 2 ? `There — the yellow outline.` : `Where does the ${PIECES[drag.i].name.toLowerCase()} go?`) : 'Drag each piece to where it belongs. Stuck? Miss twice and we’ll show you.'}</p>
      <div className={s.tray}>
        {TRAY.filter(i => !placed.includes(i)).map(i => { const p = PIECES[i]; return (
          <button key={i} className={`${s.trayPiece} ${drag?.i === i ? s.lifted : ''} ${miss === i ? s.miss : ''}`}
            onPointerDown={e => { e.preventDefault(); const t = (e.currentTarget.querySelector('svg') as SVGSVGElement).getBoundingClientRect(); setDrag({ i, gx: e.clientX - t.left, gy: e.clientY - t.top, x: e.clientX, y: e.clientY }); buzz(6); }}>
            <svg viewBox={`${p.x0} ${p.y0} ${p.w} ${p.h}`} style={{ width: p.w * k, height: p.h * k }}>{p.bricks.map((b, j) => <BrickG key={j} b={b} />)}</svg>
            <span>{p.name}</span>
          </button>); })}
      </div>
      {drag && rr && (() => { const p = PIECES[drag.i]; return (
        <svg className={s.floating} viewBox={`${p.x0} ${p.y0} ${p.w} ${p.h}`} style={{ left: drag.x - drag.gx - rr.left, top: drag.y - drag.gy - rr.top, width: p.w * k, height: p.h * k }}>
          {p.bricks.map((b, j) => <BrickG key={j} b={b} />)}
        </svg>); })()}
    </div>, host);
}
