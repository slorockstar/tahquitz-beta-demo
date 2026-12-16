'use client';
// Dial — stand-in for the round milled-glass dial fused over the screen (think last-gen iPod click wheel).
// Ring: slide your finger around it to turn (one "click" every 15°).  Four etched hard buttons: MENU (top),
// ⏮ (left), ⏭ (right), ⏯ (bottom, hold = Crew Call).  Centre glass button = select.
// Keyboard / mouse wheel also drive it on a desktop: ← → turn, ↑ menu, ↓ play, Enter select, wheel turns.
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';

export type DialEvent = 'menu' | 'prev' | 'next' | 'play' | 'center' | 'crew';
const buzz = (ms: number | number[] = 6) => { try { navigator.vibrate?.(ms); } catch {} };
const STEP = 15; // degrees per click

export default function Dial({ onTurn, onPress }: { onTurn: (steps: number) => void; onPress: (e: DialEvent) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ a: number; acc: number; moved: number; x: number; y: number; hold: any; zone: DialEvent | null } | null>(null);
  const [spin, setSpin] = useState(0);       // visual rotation of the milled texture
  const [lit, setLit] = useState<DialEvent | null>(null);
  const fire = (e: DialEvent) => { setLit(e); setTimeout(() => setLit(null), 180); buzz(e === 'crew' ? [20, 40, 20] : 10); onPress(e); };
  const turn = (n: number) => { setSpin(v => v + n * STEP); buzz(4); onTurn(n); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1);
      else if (e.key === 'ArrowUp' || e.key === 'Escape') fire('menu'); else if (e.key === 'ArrowDown' || e.key === ' ') fire('play');
      else if (e.key === 'Enter') fire('center'); else if (e.key === '[') fire('prev'); else if (e.key === ']') fire('next'); else return;
      e.preventDefault();
    };
    let acc = 0;
    const w = (e: WheelEvent) => { acc += e.deltaY; while (Math.abs(acc) > 40) { turn(acc > 0 ? 1 : -1); acc -= Math.sign(acc) * 40; } };
    window.addEventListener('keydown', k); const el = ref.current; el?.addEventListener('wheel', w, { passive: true });
    return () => { window.removeEventListener('keydown', k); el?.removeEventListener('wheel', w); };
  });

  const geo = (cx: number, cy: number) => { const r = ref.current!.getBoundingClientRect(); const x = cx - (r.left + r.width / 2), y = cy - (r.top + r.height / 2); return { x, y, d: Math.hypot(x, y) / (r.width / 2), a: Math.atan2(y, x) * 180 / Math.PI }; };
  const zoneOf = (a: number): DialEvent => (a > -135 && a < -45 ? 'menu' : a >= -45 && a <= 45 ? 'next' : a > 45 && a < 135 ? 'play' : 'prev');

  return (
    <div ref={ref} id="holo-dial" className={s.dial} style={{ ['--spin' as any]: `${spin}deg` }}
      onPointerDown={e => {
        e.stopPropagation(); const g = geo(e.clientX, e.clientY); if (g.d > 1.02) return;
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        if (g.d < 0.36) { drag.current = { a: g.a, acc: 0, moved: 0, x: e.clientX, y: e.clientY, hold: 0, zone: 'center' }; return; }
        const zone = zoneOf(g.a);
        const d = { a: g.a, acc: 0, moved: 0, x: e.clientX, y: e.clientY, hold: 0 as any, zone: zone as DialEvent | null };
        if (zone === 'play') d.hold = setTimeout(() => { if (drag.current === d && d.moved < 6) { d.zone = null; fire('crew'); } }, 650);
        drag.current = d;
      }}
      onPointerMove={e => {
        const d = drag.current; if (!d || d.zone === 'center') return; const g = geo(e.clientX, e.clientY);
        let da = g.a - d.a; if (da > 180) da -= 360; if (da < -180) da += 360; d.a = g.a; d.acc += da; d.moved += Math.abs(da);
        if (d.moved > 6) clearTimeout(d.hold);
        while (Math.abs(d.acc) >= STEP) { turn(d.acc > 0 ? 1 : -1); d.acc -= Math.sign(d.acc) * STEP; }
      }}
      onPointerUp={e => {
        e.stopPropagation(); const d = drag.current; drag.current = null; if (!d) return; clearTimeout(d.hold);
        if (d.zone && d.moved < 6 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14) fire(d.zone);
      }}
      onPointerCancel={() => { const d = drag.current; if (d) clearTimeout(d.hold); drag.current = null; }}>
      <div className={s.dialGlass} />
      <div className={s.dialMill} />
      <span className={`${s.dk} ${s.dkTop} ${lit === 'menu' ? s.dkLit : ''}`}>MENU</span>
      <span className={`${s.dk} ${s.dkL} ${lit === 'prev' ? s.dkLit : ''}`}><svg viewBox="0 0 24 24"><path d="M6 6v12M18 6l-9 6 9 6z" /></svg></span>
      <span className={`${s.dk} ${s.dkR} ${lit === 'next' ? s.dkLit : ''}`}><svg viewBox="0 0 24 24"><path d="M18 6v12M6 6l9 6-9 6z" /></svg></span>
      <span className={`${s.dk} ${s.dkB} ${lit === 'play' || lit === 'crew' ? s.dkLit : ''}`}><svg viewBox="0 0 24 24"><path d="M5 6l7 6-7 6zM15 6v12M19 6v12" /></svg></span>
      <div className={`${s.dialCenter} ${lit === 'center' ? s.dkLit : ''}`} />
    </div>
  );
}
