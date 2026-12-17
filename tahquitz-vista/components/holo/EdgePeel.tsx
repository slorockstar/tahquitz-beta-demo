'use client';
// EdgePeel — pull the edge of the screen to flip to the next section.
// Put your finger on the left or right edge and drag inward: a liquid holographic sheet (same globe palette and dotted
// skin as the page transitions) bulges out from the edge right where your finger is, showing the section it leads to.
// Let go past a third of the screen and it sweeps across to that section; let go early and it springs back.
import { useRef, useState } from 'react';
import s from './holo.module.css';

const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };

export default function EdgePeel({ prevLabel, nextLabel, onPrev, onNext }: { prevLabel?: string; nextLabel?: string; onPrev?: () => void; onNext?: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [p, setP] = useState<{ side: -1 | 1; x: number; y: number; done: boolean; back: boolean } | null>(null);
  const st = useRef<{ side: -1 | 1; armed: boolean } | null>(null);
  const size = () => root.current!.getBoundingClientRect();

  const down = (side: -1 | 1) => (e: React.PointerEvent) => {
    if ((side < 0 && !onPrev) || (side > 0 && !onNext)) return;
    e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const r = size(); st.current = { side, armed: false }; setP({ side, x: 0, y: e.clientY - r.top, done: false, back: false }); buzz(6);
  };
  const move = (e: React.PointerEvent) => {
    const c = st.current; if (!c) return; const r = size();
    const x = Math.max(0, c.side < 0 ? e.clientX - r.left : r.right - e.clientX), armed = x > r.width * 0.33;
    if (armed !== c.armed) { c.armed = armed; buzz(armed ? 14 : 5); }
    setP(v => v && { ...v, x, y: e.clientY - r.top });
  };
  const up = () => {
    const c = st.current; st.current = null; if (!c) return;
    if (c.armed) { setP(v => v && { ...v, done: true }); (c.side < 0 ? onPrev : onNext)?.(); setTimeout(() => setP(null), 650); }
    else { setP(v => v && { ...v, x: 0, back: true }); setTimeout(() => setP(null), 380); }
  };

  const W = root.current?.clientWidth ?? 400, H = root.current?.clientHeight ?? 800;
  let path = '';
  if (p) {
    const dx = p.done ? W * 1.4 : p.x, R = 90 + dx * 0.9, y = p.y;
    const e = p.side < 0 ? 0 : W, sx = p.side < 0 ? 1 : -1, X = e + sx * dx;
    // a smooth bulge anchored on the edge, tip at the finger
    path = `M${e},${y - R * 1.7} C${e},${y - R * 0.7} ${X},${y - R * 0.55} ${X},${y} C${X},${y + R * 0.55} ${e},${y + R * 0.7} ${e},${y + R * 1.7} Z`;
  }
  const label = p ? (p.side < 0 ? prevLabel : nextLabel) : '';
  const show = p && p.x > 70 && !p.done;

  return (
    <div ref={root} className={s.peelRoot}>
      <div className={`${s.peelEdge} ${s.peelL}`} onPointerDown={down(-1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className={`${s.peelEdge} ${s.peelR}`} onPointerDown={down(1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {p && <svg className={`${s.peelSvg} ${p.done || p.back ? s.peelAnim : ''}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id="peelIri" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#00AFCB" /><stop offset=".45" stopColor="#7a5cff" /><stop offset=".75" stopColor="#ff8fd8" /><stop offset="1" stopColor="#7fe3ff" /></linearGradient>
          <radialGradient id="peelShine" cx=".3" cy=".2" r=".8"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <pattern id="peelDots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="1" fill="#fff" opacity=".45" /></pattern>
        </defs>
        <path d={path} fill="url(#peelIri)" />
        <path d={path} fill="url(#peelDots)" />
        <path d={path} fill="url(#peelShine)" />
        <path d={path} fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="1.5" />
      </svg>}
      {show && <div className={s.peelLabel} style={{ top: p!.y, [p!.side < 0 ? 'left' : 'right']: Math.max(8, p!.x * 0.42 - 40) } as any}>{p!.side < 0 ? '‹ ' : ''}{label}{p!.side > 0 ? ' ›' : ''}</div>}
    </div>
  );
}
