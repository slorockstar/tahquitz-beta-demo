'use client';
// EdgeLevers — quick cabin controls & navigation from the screen edges.
//   LEFT edge:  drag up/down = Window shade (electrochromic tint) · quick swipe right = back to Flight globe
//   RIGHT edge: drag up/down = Suite temperature (18°–26°C)       · quick swipe left  = next section
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';

const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch {} };

export default function EdgeLevers({
  shade, temp, nextLabel, onShade, onTemp, onHome, onNext,
}: {
  shade: number; temp: number; nextLabel: string;
  onShade: (v: number) => void; onTemp: (v: number) => void;
  onHome: () => void; onNext: () => void;
}) {
  const [p, setP] = useState<{ side: -1 | 1; y: number; out: number; mode: 'none' | 'v' | 'h'; dx: number } | null>(null);
  const st = useRef<{ side: -1 | 1; x0: number; y0: number; v0: number; last: number; mode: 'none' | 'v' | 'h'; armed: boolean } | null>(null);
  const raf = useRef(0); const outT = useRef(0); const out = useRef(0); const y = useRef(0); const dxRef = useRef(0);

  const anim = () => {
    out.current += (outT.current - out.current) * 0.22;
    setP(v => (v ? { ...v, out: out.current, y: y.current, dx: dxRef.current } : v));
    if (outT.current === 0 && out.current < 0.02) { setP(null); return; }
    raf.current = requestAnimationFrame(anim);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const down = (side: -1 | 1) => (e: React.PointerEvent) => {
    e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    y.current = e.clientY - r.top; dxRef.current = 0;
    const v0 = side < 0 ? shade : temp;
    st.current = { side, x0: e.clientX, y0: e.clientY, v0, last: Math.round(v0 * 10), mode: 'none', armed: false };
    outT.current = 1;
    setP({ side, y: y.current, out: 0, mode: 'none', dx: 0 });
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(anim); buzz(6);
  };

  const move = (e: React.PointerEvent) => {
    const c = st.current; if (!c) return;
    const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    y.current = e.clientY - r.top;
    const rawDx = e.clientX - c.x0, rawDy = e.clientY - c.y0;
    const inward = c.side < 0 ? rawDx : -rawDx;

    if (c.mode === 'none' && Math.hypot(rawDx, rawDy) > 10) {
      c.mode = inward > 8 && Math.abs(rawDx) > Math.abs(rawDy) * 1.1 ? 'h' : 'v';
      setP(v => (v ? { ...v, mode: c.mode } : v));
    }

    if (c.mode === 'h') {
      dxRef.current = Math.max(0, Math.min(140, inward));
      const armed = inward > 52;
      if (armed !== c.armed) { c.armed = armed; buzz(armed ? 14 : 5); }
    } else if (c.mode === 'v') {
      const v = Math.max(0, Math.min(1, c.v0 - rawDy / (r.height * 0.45)));
      (c.side < 0 ? onShade : onTemp)(v);
      const step = c.side < 0 ? Math.round(v * 10) : Math.round(v * 16);
      if (step !== c.last) { c.last = step; buzz(4); }
    }
  };

  const up = () => {
    const c = st.current; st.current = null; outT.current = 0;
    if (c?.mode === 'h' && c.armed) { (c.side < 0 ? onHome : onNext)(); }
  };

  const val = p ? (p.side < 0 ? shade : temp) : 0;
  const degC = (18 + temp * 8).toFixed(1); // 18.0°C – 26.0°C
  const shadeWord = shade < 0.15 ? 'Clear' : shade < 0.75 ? 'Tinted' : 'Dark';

  return (
    <div className={s.levers}>
      <div className={`${s.leverEdge} ${s.leverL}`} onPointerDown={down(-1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className={`${s.leverEdge} ${s.leverR}`} onPointerDown={down(1)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />

      {/* Vertical lever: left = Window shade, right = Temperature */}
      {p && p.mode === 'v' && (
        <div
          className={`${s.lever} ${p.side < 0 ? s.leverOnL : s.leverOnR} ${p.side < 0 ? s.leverShade : s.leverTemp}`}
          style={{ top: `clamp(26%, ${p.y}px, 54%)`, ['--o' as any]: p.out, ['--v' as any]: val }}
        >
          <div className={s.leverFill} />
          <div className={s.leverText}>
            <b>{p.side < 0 ? `${Math.round(val * 100)}%` : `${degC}°`}</b>
            <span>{p.side < 0 ? `Shade · ${shadeWord}` : 'Temp °C'}</span>
          </div>
        </div>
      )}

      {/* Quick horizontal drag pill: left → Flight globe, right → Next section */}
      {p && p.mode === 'h' && p.dx > 10 && (
        <div
          className={`${s.edgeQuick} ${p.side < 0 ? s.edgeQuickL : s.edgeQuickR} ${p.dx > 52 ? s.edgeQuickOn : ''}`}
          style={{ top: `clamp(22%, ${p.y}px, 56%)`, transform: `translateY(-50%) translateX(${p.side < 0 ? Math.min(28, p.dx * 0.35) : -Math.min(28, p.dx * 0.35)}px)` }}
        >
          {p.side < 0 ? '‹ Flight' : `${nextLabel} ›`}
        </div>
      )}
    </div>
  );
}
