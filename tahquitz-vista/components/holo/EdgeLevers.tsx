'use client';
// EdgeLevers — quick controls that live in the screen edges, an "up/down" feeling the dial doesn't have.
// Pull in from the LEFT edge: volume. From the RIGHT edge: reading light. A liquid glass column swells out of the edge
// under your finger; slide up or down and the holographic fill rises and falls (ticks every 10%). Let go and it melts back.
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';

const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch {} };

export default function EdgeLevers({ volume, light, onVolume, onLight }: { volume: number; light: number; onVolume: (v: number) => void; onLight: (v: number) => void }) {
  const [p, setP] = useState<{ side: -1 | 1; y: number; out: number } | null>(null);
  const st = useRef<{ side: -1 | 1; y0: number; v0: number; last: number } | null>(null);
  const raf = useRef(0); const outT = useRef(0); const out = useRef(0); const y = useRef(0);
  const anim = () => { out.current += (outT.current - out.current) * 0.2; setP(v => (v ? { ...v, out: out.current, y: y.current } : v));
    if (outT.current === 0 && out.current < 0.02) { setP(null); return; } raf.current = requestAnimationFrame(anim); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const down = (side: -1 | 1) => (e: React.PointerEvent) => {
    e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect(); y.current = e.clientY - r.top;
    const v0 = side < 0 ? volume : light; st.current = { side, y0: e.clientY, v0, last: Math.round(v0 * 10) };
    outT.current = 1; setP({ side, y: y.current, out: 0 }); cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(anim); buzz(8);
  };
  const move = (e: React.PointerEvent) => {
    const c = st.current; if (!c) return; const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    y.current = e.clientY - r.top; const v = Math.max(0, Math.min(1, c.v0 - (e.clientY - c.y0) / (r.height * 0.45)));
    (c.side < 0 ? onVolume : onLight)(v); const step = Math.round(v * 10); if (step !== c.last) { c.last = step; buzz(4); }
  };
  const up = () => { st.current = null; outT.current = 0; };

  const val = p ? (p.side < 0 ? volume : light) : 0;
  return (
    <div className={s.levers}>
      <div className={`${s.leverEdge} ${s.leverL}`} onPointerDown={down(-1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className={`${s.leverEdge} ${s.leverR}`} onPointerDown={down(1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {p && <div className={`${s.lever} ${p.side < 0 ? s.leverOnL : s.leverOnR}`} style={{ top: `clamp(26%, ${p.y}px, 54%)`, ['--o' as any]: p.out, ['--v' as any]: val }}>
        <div className={s.leverFill} />
        <div className={s.leverText}><b>{Math.round(val * 100)}</b><span>{p.side < 0 ? 'Volume' : 'Reading light'}</span></div>
      </div>}
    </div>
  );
}
