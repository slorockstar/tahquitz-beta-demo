'use client';
// Dial — a concave glass donut fused over the screen. Your finger runs inside the groove; a soft light bead follows it
// and tiny ticks light up with every click. The centre is open glass (the 3D world shows through) with a small pearl to press.
// Four quiet notches in the groove act as buttons: top = menu, left/right = previous/next, bottom = play (hold = crew).
// Keyboard / mouse wheel also drive it on a desktop: ← → turn, ↑ menu, ↓ play, Enter select, wheel turns.
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';

export type DialEvent = 'menu' | 'prev' | 'next' | 'play' | 'center' | 'crew';
const buzz = (ms: number | number[] = 6) => { try { navigator.vibrate?.(ms); } catch {} };
const STEP = 15, TICKS = 24;

export default function Dial({ onTurn, onPress }: { onTurn: (steps: number) => void; onPress: (e: DialEvent) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ a: number; acc: number; moved: number; x: number; y: number; hold: any; zone: DialEvent | null } | null>(null);
  const [bead, setBead] = useState<{ a: number; on: boolean }>({ a: -90, on: false });
  const [tick, setTick] = useState(0);
  const [lit, setLit] = useState<DialEvent | null>(null);
  const fire = (e: DialEvent) => { setLit(e); setTimeout(() => setLit(null), 220); buzz(e === 'crew' ? [20, 40, 20] : 10); onPress(e); };
  const turn = (n: number) => { setTick(v => v + n); buzz(4); onTurn(n); };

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

  const geo = (cx: number, cy: number) => { const r = ref.current!.getBoundingClientRect(); const x = cx - (r.left + r.width / 2), y = cy - (r.top + r.height / 2); return { d: Math.hypot(x, y) / (r.width / 2), a: Math.atan2(y, x) * 180 / Math.PI }; };
  const zoneOf = (a: number): DialEvent => (a > -135 && a < -45 ? 'menu' : a >= -45 && a <= 45 ? 'next' : a > 45 && a < 135 ? 'play' : 'prev');
  const activeTick = ((tick % TICKS) + TICKS) % TICKS;

  return (
    <div ref={ref} id="holo-dial" className={s.donutDial}
      onPointerDown={e => {
        e.stopPropagation(); const g = geo(e.clientX, e.clientY); if (g.d > 1.02) return;
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        if (g.d < 0.5) { drag.current = { a: g.a, acc: 0, moved: 0, x: e.clientX, y: e.clientY, hold: 0, zone: 'center' }; return; }
        setBead({ a: g.a, on: true });
        const d = { a: g.a, acc: 0, moved: 0, x: e.clientX, y: e.clientY, hold: 0 as any, zone: zoneOf(g.a) as DialEvent | null };
        if (d.zone === 'play') d.hold = setTimeout(() => { if (drag.current === d && d.moved < 6) { d.zone = null; fire('crew'); } }, 650);
        drag.current = d;
      }}
      onPointerMove={e => {
        const d = drag.current; if (!d || d.zone === 'center') return; const g = geo(e.clientX, e.clientY);
        let da = g.a - d.a; if (da > 180) da -= 360; if (da < -180) da += 360; d.a = g.a; d.acc += da; d.moved += Math.abs(da);
        setBead({ a: g.a, on: true }); if (d.moved > 6) clearTimeout(d.hold);
        while (Math.abs(d.acc) >= STEP) { turn(d.acc > 0 ? 1 : -1); d.acc -= Math.sign(d.acc) * STEP; }
      }}
      onPointerUp={e => {
        e.stopPropagation(); const d = drag.current; drag.current = null; setBead(b => ({ ...b, on: false })); if (!d) return; clearTimeout(d.hold);
        if (d.zone && d.moved < 6 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14) fire(d.zone);
      }}
      onPointerCancel={() => { const d = drag.current; if (d) clearTimeout(d.hold); drag.current = null; setBead(b => ({ ...b, on: false })); }}>
      <div className={s.donut} />
      <div className={s.groove} />
      {Array.from({ length: TICKS }, (_, i) => <i key={i} className={`${s.tick} ${i === activeTick ? s.tickOn : ''}`} style={{ transform: `rotate(${i * (360 / TICKS)}deg) translateY(-25.9cqw)` }} />)}
      <span className={`${s.notch} ${s.nTop} ${lit === 'menu' ? s.notchLit : ''}`}><svg viewBox="0 0 24 24"><path d="M7 9h10M7 15h10" /></svg></span>
      <span className={`${s.notch} ${s.nL} ${lit === 'prev' ? s.notchLit : ''}`}><svg viewBox="0 0 24 24"><path d="M14 7l-5 5 5 5" /></svg></span>
      <span className={`${s.notch} ${s.nR} ${lit === 'next' ? s.notchLit : ''}`}><svg viewBox="0 0 24 24"><path d="M10 7l5 5-5 5" /></svg></span>
      <span className={`${s.notch} ${s.nB} ${lit === 'play' || lit === 'crew' ? s.notchLit : ''}`}><svg viewBox="0 0 24 24"><path d="M9 7.5v9l7-4.5z" /></svg></span>
      <i className={`${s.bead} ${bead.on ? s.beadOn : ''}`} style={{ transform: `rotate(${bead.a + 90}deg) translateY(-25.9cqw)` }} />
      <div className={`${s.pearl} ${lit === 'center' ? s.pearlLit : ''}`} />
    </div>
  );
}
