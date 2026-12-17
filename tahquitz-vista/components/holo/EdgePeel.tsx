'use client';
// EdgePeel — pull the edge of the screen to flip sections (inspired by the "sidebar entry" reference).
// Put a finger on the left or right edge and drag inward: a liquid holographic sheet bulges out right under your finger.
// Pull past a third of the screen and the sheet opens into a side panel with a column of section spheres;
// slide your finger up or down to pick one (it grows and the phone ticks), let go to go there.
// Let go early and the sheet springs back. The fill matches the page transitions (globe palette, dotted skin).
import { useRef, useState } from 'react';
import s from './holo.module.css';

const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
export type PeelItem = { id: string; label: string };

export default function EdgePeel({ items, current, onPick }: { items: PeelItem[]; current: string; onPick: (id: string) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [p, setP] = useState<{ side: -1 | 1; x: number; y: number; done: boolean; back: boolean; open: boolean; hot: number } | null>(null);
  const st = useRef<{ side: -1 | 1; open: boolean; hot: number } | null>(null);
  const size = () => root.current!.getBoundingClientRect();
  const cur = items.findIndex(i => i.id === current);

  // the column of spheres, vertically centred around the middle of the screen
  const colY = (i: number, H: number) => H * 0.42 + (i - (items.length - 1) / 2) * Math.min(64, H * 0.075);
  const pickAt = (y: number, H: number) => { let best = 0, bd = Infinity; items.forEach((_, i) => { const d = Math.abs(colY(i, H) - y); if (d < bd) { bd = d; best = i; } }); return best; };

  const down = (side: -1 | 1) => (e: React.PointerEvent) => {
    e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const r = size(); st.current = { side, open: false, hot: cur }; setP({ side, x: 0, y: e.clientY - r.top, done: false, back: false, open: false, hot: cur }); buzz(6);
  };
  const move = (e: React.PointerEvent) => {
    const c = st.current; if (!c) return; const r = size();
    const x = Math.max(0, c.side < 0 ? e.clientX - r.left : r.right - e.clientX), y = e.clientY - r.top;
    if (!c.open && x > r.width * 0.33) { c.open = true; buzz(16); }
    if (c.open) { const h = pickAt(y, r.height); if (h !== c.hot) { c.hot = h; buzz(5); } }
    setP(v => v && { ...v, x, y, open: c.open, hot: c.hot });
  };
  const up = () => {
    const c = st.current; st.current = null; if (!c) return;
    if (c.open) { setP(v => v && { ...v, done: true }); if (c.hot !== cur) onPick(items[c.hot].id); setTimeout(() => setP(null), 600); }
    else { setP(v => v && { ...v, x: 0, back: true }); setTimeout(() => setP(null), 380); }
  };

  const W = root.current?.clientWidth ?? 400, H = root.current?.clientHeight ?? 800;
  let path = '';
  if (p) {
    const e = p.side < 0 ? 0 : W, sx = p.side < 0 ? 1 : -1;
    if (p.open || p.done) {
      // open: a full-height panel whose inner edge still bulges toward the finger
      const panel = p.done ? W * 1.2 : W * 0.34, tip = p.done ? W * 1.2 : Math.max(panel, Math.min(W * 0.6, p.x)), y = p.y;
      const P = e + sx * panel, T = e + sx * tip;
      path = `M${e},-20 L${P},-20 C${P},${y - 220} ${T},${y - 90} ${T},${y} C${T},${y + 90} ${P},${y + 220} ${P},${H + 20} L${e},${H + 20} Z`;
    } else {
      const dx = p.x, R = 90 + dx * 0.9, y = p.y, X = e + sx * dx;
      path = `M${e},${y - R * 1.7} C${e},${y - R * 0.7} ${X},${y - R * 0.55} ${X},${y} C${X},${y + R * 0.55} ${e},${y + R * 0.7} ${e},${y + R * 1.7} Z`;
    }
  }

  return (
    <div ref={root} className={s.peelRoot}>
      <div className={`${s.peelEdge} ${s.peelL}`} onPointerDown={down(-1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className={`${s.peelEdge} ${s.peelR}`} onPointerDown={down(1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {p && <svg className={`${s.peelSvg} ${p.done || p.back ? s.peelAnim : ''}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="peelIri" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#00AFCB" /><stop offset=".45" stopColor="#7a5cff" /><stop offset=".75" stopColor="#ff8fd8" /><stop offset="1" stopColor="#7fe3ff" /></linearGradient>
          <radialGradient id="peelShine" cx=".3" cy=".2" r=".8"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <pattern id="peelDots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="1" fill="#fff" opacity=".4" /></pattern>
        </defs>
        <path d={path} fill="url(#peelIri)" /><path d={path} fill="url(#peelDots)" /><path d={path} fill="url(#peelShine)" />
        <path d={path} fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="1.5" />
      </svg>}
      {p && p.open && !p.done && <div className={`${s.peelCol} ${p.side > 0 ? s.peelColR : ""}`} style={{ [p.side < 0 ? 'left' : 'right']: W * 0.08 } as any}>
        {items.map((it, i) => <div key={it.id} className={`${s.peelOrb} ${i === p.hot ? s.peelOrbOn : ''} ${i === cur ? s.peelOrbCur : ''}`} style={{ top: colY(i, H) }}>
          <i /><span>{it.label}</span></div>)}
      </div>}
    </div>
  );
}
