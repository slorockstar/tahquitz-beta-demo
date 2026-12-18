'use client';
// Dial2 — a pure glass donut, nothing printed on it. Your finger runs in the groove (a soft bead of light follows it);
// the open centre is a live window: now playing art, or the flight's time to go. A thin arc in the groove shows progress
// (track, film or flight). Tap the centre to open the menu / choose; tap the top, sides or bottom of the ring for
// menu, previous, next and play (still there, just invisible); hold the bottom for crew.
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';
import type { DialEvent } from './Dial';
export type { DialEvent } from './Dial';

const buzz = (ms: number | number[] = 6) => { try { navigator.vibrate?.(ms); } catch {} };
const STEP = 15;

export default function Dial2({ onTurn, onPress, center, arc }: { onTurn: (steps: number) => void; onPress: (e: DialEvent) => void; center?: React.ReactNode; arc?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ a: number; acc: number; moved: number; x: number; y: number; hold: any; zone: DialEvent | null } | null>(null);
  const [bead, setBead] = useState<{ a: number; on: boolean }>({ a: -90, on: false });
  const [pulse, setPulse] = useState(0);
  const fire = (e: DialEvent) => { setPulse(p => p + 1); buzz(e === 'crew' ? [20, 40, 20] : 10); onPress(e); };
  const turn = (n: number) => { buzz(4); onTurn(n); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1);
      else if (e.key === 'ArrowUp' || e.key === 'Escape') fire('menu'); else if (e.key === 'ArrowDown' || e.key === ' ') fire('play');
      else if (e.key === 'Enter') fire('center'); else return; e.preventDefault();
    };
    let acc = 0; const w = (e: WheelEvent) => { acc += e.deltaY; while (Math.abs(acc) > 40) { turn(acc > 0 ? 1 : -1); acc -= Math.sign(acc) * 40; } };
    window.addEventListener('keydown', k); const el = ref.current; el?.addEventListener('wheel', w, { passive: true });
    return () => { window.removeEventListener('keydown', k); el?.removeEventListener('wheel', w); };
  });

  const geo = (cx: number, cy: number) => { const r = ref.current!.getBoundingClientRect(); const x = cx - (r.left + r.width / 2), y = cy - (r.top + r.height / 2); return { d: Math.hypot(x, y) / (r.width / 2), a: Math.atan2(y, x) * 180 / Math.PI }; };
  const zoneOf = (a: number): DialEvent => (a > -135 && a < -45 ? 'menu' : a >= -45 && a <= 45 ? 'next' : a > 45 && a < 135 ? 'play' : 'prev');
  const C = 2 * Math.PI * 40.5;

  return (
    <div ref={ref} id="holo-dial" className={s.donutDial}
      onPointerDown={e => {
        e.stopPropagation(); const g = geo(e.clientX, e.clientY); if (g.d > 1.02) return;
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        if (g.d < 0.58) { drag.current = { a: g.a, acc: 0, moved: 0, x: e.clientX, y: e.clientY, hold: 0, zone: 'center' }; return; }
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
      {arc != null && <svg className={s.dialArc} viewBox="0 0 100 100"><circle cx="50" cy="50" r="40.5" /><circle cx="50" cy="50" r="40.5" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - Math.max(0, Math.min(1, arc))) }} /></svg>}
      <i className={`${s.bead} ${bead.on ? s.beadOn : ''}`} style={{ transform: `rotate(${bead.a + 90}deg) translateY(-25.9cqw)` }} />
      {center ? <div className={s.dialWindow} key={pulse}>{center}</div> : <div className={s.dialLens} key={pulse} />}
    </div>
  );
}
