'use client';
// EdgePeel — pull the edge of the screen to flip sections.
// Finger on the left or right edge, drag inward: a dark holographic sheet (navy glass with a cool iridescent edge, like the
// home globe) bulges out under your finger. Pull past a third and it opens into a side panel of section spheres;
// slide up/down to pick, let go to go. Pull back and it closes again. All motion is spring-smoothed every frame.
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';

const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
export type PeelItem = { id: string; label: string };
type Anim = { x: number; y: number; o: number; vx: number; vy: number; vo: number };

export default function EdgePeel({ items, current, onPick }: { items: PeelItem[]; current: string; onPick: (id: string) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [, force] = useState(0);
  const tgt = useRef<{ side: -1 | 1; x: number; y: number; open: boolean; hot: number; phase: 'drag' | 'commit' | 'back' } | null>(null);
  const an = useRef<Anim>({ x: 0, y: 0, o: 0, vx: 0, vy: 0, vo: 0 });
  const raf = useRef(0);
  const cur = items.findIndex(i => i.id === current);
  const size = () => root.current!.getBoundingClientRect();
  const colY = (i: number, H: number) => H * 0.42 + (i - (items.length - 1) / 2) * Math.min(64, H * 0.075);
  const pickAt = (y: number, H: number) => { let b = 0, bd = Infinity; items.forEach((_, i) => { const d = Math.abs(colY(i, H) - y); if (d < bd) { bd = d; b = i; } }); return b; };

  // spring loop: the sheet chases the finger smoothly and keeps moving (never freezes into a straight line)
  const tick = () => {
    const t = tgt.current, a = an.current; if (!t) return;
    const W = root.current?.clientWidth ?? 400;
    const tx = t.phase === 'commit' ? W * 1.25 : t.phase === 'back' ? 0 : t.x, to = t.phase === 'back' ? 0 : t.open || t.phase === 'commit' ? 1 : 0;
    a.vx = (a.vx + (tx - a.x) * 0.2) * 0.7; a.x += a.vx;
    a.vy = (a.vy + (t.y - a.y) * 0.22) * 0.68; a.y += a.vy;
    a.vo = (a.vo + (to - a.o) * 0.12) * 0.74; a.o += a.vo;
    force(n => n + 1);
    const settled = t.phase !== 'drag' && Math.abs(a.vx) < 0.3 && Math.abs(tx - a.x) < 1;
    if (settled) { tgt.current = null; force(n => n + 1); return; }
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const down = (side: -1 | 1) => (e: React.PointerEvent) => {
    e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const r = size(), y = e.clientY - r.top; tgt.current = { side, x: 0, y, open: false, hot: cur, phase: 'drag' };
    an.current = { x: 0, y, o: 0, vx: 0, vy: 0, vo: 0 }; cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(tick); buzz(6);
  };
  const move = (e: React.PointerEvent) => {
    const t = tgt.current; if (!t || t.phase !== 'drag') return; const r = size();
    t.x = Math.max(0, t.side < 0 ? e.clientX - r.left : r.right - e.clientX); t.y = e.clientY - r.top;
    const was = t.open; t.open = t.open ? t.x > r.width * 0.24 : t.x > r.width * 0.33; // hysteresis: pull back to close
    if (t.open !== was) buzz(t.open ? 16 : 6);
    if (t.open) { const h = pickAt(t.y, r.height); if (h !== t.hot) { t.hot = h; buzz(5); } }
  };
  const up = () => {
    const t = tgt.current; if (!t || t.phase !== 'drag') return;
    // picking hands over to the page transition; the sheet melts back into the edge instead of sweeping across
    if (t.open && t.hot !== cur) onPick(items[t.hot].id);
    t.phase = 'back';
  };

  const t = tgt.current, a = an.current;
  const W = root.current?.clientWidth ?? 400, H = root.current?.clientHeight ?? 800;
  let path = '';
  if (t) {
    const e = t.side < 0 ? 0 : W, sx = t.side < 0 ? 1 : -1, y = a.y, o = Math.max(0, Math.min(1, a.o));
    const dx = Math.max(0, a.x);
    // blend from a soft bulge (closed) to a full-height panel whose edge still swells toward the finger (open)
    const R = 90 + dx * 0.9, panel = W * 0.34 * o, top = (y - R * 1.7) * (1 - o) - 20 * o, bot = (y + R * 1.7) * (1 - o) + (H + 20) * o;
    const P = e + sx * panel, X = e + sx * Math.max(panel + 18 * o, dx);
    const c1 = 0.7 * (1 - o) + 0.45 * o, c2 = 0.55;
    path = `M${e},${top} L${P},${top} C${P},${y - (y - top) * c1} ${X},${y - R * c2} ${X},${y} C${X},${y + R * c2} ${P},${y + (bot - y) * c1} ${P},${bot} L${e},${bot} Z`;
  }
  const showCol = t && a.o > 0.5 && t.phase === 'drag';

  return (
    <div ref={root} className={s.peelRoot}>
      <div className={`${s.peelEdge} ${s.peelL}`} onPointerDown={down(-1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className={`${s.peelEdge} ${s.peelR}`} onPointerDown={down(1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {t && <svg className={s.peelSvg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="peelBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0b1a5c" /><stop offset=".55" stopColor="#06103d" /><stop offset="1" stopColor="#0a2a6e" /></linearGradient>
          <linearGradient id="peelEdgeG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fe3ff" stopOpacity=".1" /><stop offset=".35" stopColor="#7fe3ff" /><stop offset=".6" stopColor="#9db4ff" /><stop offset=".8" stopColor="#c9b8ff" stopOpacity=".7" /><stop offset="1" stopColor="#7fe3ff" stopOpacity=".1" /></linearGradient>
          <radialGradient id="peelGlow" cx={t.side < 0 ? '.85' : '.15'} cy={String(a.y / H)} r=".6"><stop offset="0" stopColor="#5fd4ff" stopOpacity=".28" /><stop offset="1" stopColor="#5fd4ff" stopOpacity="0" /></radialGradient>
        </defs>
        <path d={path} fill="url(#peelBody)" fillOpacity=".92" /><path d={path} fill="url(#peelGlow)" />
        <path d={path} fill="none" stroke="url(#peelEdgeG)" strokeWidth="1.6" />
      </svg>}
      {showCol && <div className={`${s.peelCol} ${t!.side > 0 ? s.peelColR : ''}`} style={{ [t!.side < 0 ? 'left' : 'right']: W * 0.08, opacity: Math.min(1, (a.o - 0.5) * 3) } as any}>
        {items.map((it, i) => <div key={it.id} className={`${s.peelOrb} ${i === t!.hot ? s.peelOrbOn : ''} ${i === cur ? s.peelOrbCur : ''}`} style={{ top: colY(i, H) }}><i /><span>{it.label}</span></div>)}
      </div>}
    </div>
  );
}
