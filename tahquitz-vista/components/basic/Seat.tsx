'use client';
// Seat — side profile with articulated headrest, back, seat pan, legrest and footrest.
// Joints are circles; cushions are rounded strokes. Drag on the seat to move the selected part, or pick a state.
import { useEffect, useRef, useState } from 'react';
import s from './seat.module.css';

type Pose = { head: number; back: number; seat: number; leg: number; foot: number };
type Part = keyof Pose;
const PARTS: { k: Part; n: string }[] = [
  { k: 'head', n: 'Headrest' }, { k: 'back', n: 'Back' }, { k: 'seat', n: 'Seat' }, { k: 'leg', n: 'Legrest' }, { k: 'foot', n: 'Footrest' },
];
const STATES: { n: string; p: Pose; note: string }[] = [
  { n: 'Take-off', p: { head: 0, back: 0, seat: 0, leg: 0, foot: 0 }, note: 'Upright for taxi, take-off and landing — thank you.' },
  { n: 'Relax', p: { head: 0.3, back: 0.25, seat: 0.3, leg: 0.35, foot: 0.2 }, note: 'Light recline for dining and work' },
  { n: 'Lounge', p: { head: 0.55, back: 0.5, seat: 0.6, leg: 0.7, foot: 0.55 }, note: 'Movie mode: legs up, head cradled' },
  { n: 'Zero-G', p: { head: 0.4, back: 0.58, seat: 1, leg: 0.88, foot: 0.75 }, note: 'Knees above heart, weight spread evenly' },
  { n: 'Bed', p: { head: 0, back: 1, seat: 0, leg: 1, foot: 1 }, note: 'Sleep well. Lights will dim, and we’ll wake you gently 40 min before landing.' },
];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const rad = (d: number) => (d * Math.PI) / 180;

function geo(p: Pose) {
  const H = { x: 168, y: 150 };
  const tb = 105 + 75 * p.back, ts = 7 * p.seat, tl = -78 + 78 * p.leg + 6 * p.seat;
  const th = tb - 28 * p.head;
  const at = (o: { x: number; y: number }, ang: number, L: number) => ({ x: o.x + L * Math.cos(rad(ang)), y: o.y - L * Math.sin(rad(ang)) });
  const B = at(H, tb, 104);     // top of back
  const Hd = at(B, th, 34);     // top of headrest
  const K = at(H, ts, 78);      // knee (front of seat pan)
  const L = at(K, tl, 66);      // end of legrest
  const F = at(L, tl, 6 + 34 * p.foot); // footrest tip
  return { H, B, Hd, K, L, F };
}

export default function Seat({ tilt, preset }: { tilt: { x: number; y: number }; preset?: string }) {
  const start0 = (STATES.find(x => x.n === preset) ?? STATES[1]).p;
  const [target, setTarget] = useState<Pose>(start0);
  const [pose, setPose] = useState<Pose>(STATES[1].p);
  const [part, setPart] = useState<Part>('back');
  const [massage, setMassage] = useState(false);
  const drag = useRef<{ y: number; v: number; k: Part } | null>(null);

  // M3 Expressive spatial spring (damping 0.8, stiffness 380) drives every joint — a touch of overshoot, then settles
  const poseRef = useRef<Pose>(STATES[1].p); // starts from Relax so a preset visibly springs into place
  const vel = useRef<Pose>({ head: 0, back: 0, seat: 0, leg: 0, foot: 0 });
  useEffect(() => {
    let raf = 0, last = performance.now();
    const K = 380, Z = 0.8, C = 2 * Z * Math.sqrt(K);
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      let moving = false;
      const n = { ...poseRef.current };
      {
        (Object.keys(n) as Part[]).forEach(k => {
          const a = K * (target[k] - n[k]) - C * vel.current[k];
          vel.current[k] += a * dt; n[k] += vel.current[k] * dt;
          if (Math.abs(target[k] - n[k]) > 0.0005 || Math.abs(vel.current[k]) > 0.002) moving = true; else { n[k] = target[k]; vel.current[k] = 0; }
        });
      }
      poseRef.current = n; setPose(n);
      if (moving) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const g = geo(pose);
  const match = STATES.find(st => (Object.keys(st.p) as Part[]).every(k => Math.abs(st.p[k] - target[k]) < 0.04));
  const angle = Math.round(105 + 75 * pose.back);
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }, k: Part, w = 20) => (
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={w}
      className={`${s.cushion} ${part === k ? s.sel : ''}`}
      onPointerDown={e => { e.stopPropagation(); setPart(k); buzz(); start(e, k); }} />
  );
  function start(e: React.PointerEvent, k: Part = part) {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { y: e.clientY, v: target[k], k };
  }

  return (
    <div className={s.wrap}>
      <header className={s.head}>
        <div className={s.eyebrow}>Seat 2A · {PARTS.find(p => p.k === part)?.n} selected</div>
        <h2 className={s.title}><b>{match?.n ?? 'Custom'}</b><br /><span>{angle}° recline</span></h2>
      </header>

      <div className={s.stage}
        style={{ transform: `rotateY(${tilt.y * 0.4}deg) rotateX(${-tilt.x * 0.2}deg)` }}
        onPointerDown={e => { e.stopPropagation(); if (!drag.current) start(e); }}
        onPointerMove={e => {
          if (!drag.current) return;
          const v = clamp(drag.current.v + (e.clientY - drag.current.y) / 180, 0, 1);
          const k = drag.current.k; setTarget(t => ({ ...t, [k]: v }));
        }}
        onPointerUp={e => { e.stopPropagation(); if (drag.current) buzz(); drag.current = null; }}>
        <svg viewBox="0 0 340 250" className={s.svg}>
          <ellipse cx="170" cy="232" rx="130" ry="8" className={s.shadow} />
          {/* pedestal */}
          <path d={`M150 ${g.H.y + 12} L140 222 L200 222 L190 ${g.H.y + 12}`} className={s.base} />
          {seg(g.L, g.F, 'foot', 14)}
          {seg(g.K, g.L, 'leg', 18)}
          {seg(g.H, g.K, 'seat', 24)}
          {seg(g.H, g.B, 'back', 24)}
          {seg(g.B, g.Hd, 'head', 20)}
          {[g.H, g.K, g.L, g.B].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5} className={s.joint} />)}
          {massage && [0, 1, 2].map(i => <circle key={i} cx={(g.H.x + g.B.x) / 2} cy={(g.H.y + g.B.y) / 2} r={16} className={s.massage} style={{ animationDelay: `${i * 0.4}s` }} />)}
        </svg>
      </div>

      <div className={s.parts}>
        {PARTS.map(p => (
          <button key={p.k} id={`part-${p.k}`} className={`${s.part} ${part === p.k ? s.partOn : ''}`} onPointerDown={e => e.stopPropagation()}
            onClick={() => { setPart(p.k); buzz(); }}>
            <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" className={s.ringBg} /><circle cx="18" cy="18" r="15" className={s.ring} pathLength={1} style={{ strokeDasharray: `${pose[p.k]} 1` }} /></svg>
            <span>{p.n}</span>
          </button>
        ))}
      </div>

      <div className={s.states}>
        {STATES.map(st => (
          <button key={st.n} id={`seat-${st.n.toLowerCase()}`} className={`${s.state} ${match?.n === st.n ? s.stateOn : ''}`} onPointerDown={e => e.stopPropagation()}
            onClick={() => { setTarget(st.p); buzz(16); }}>{st.n}</button>
        ))}
        <button id="seat-massage" className={`${s.state} ${massage ? s.stateOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setMassage(m => !m); buzz(); }}>Massage</button>
      </div>
      <div className={s.note} key={match?.n}>{match?.note ?? 'Drag a cushion up or down to fine-tune'}</div>
    </div>
  );
}
