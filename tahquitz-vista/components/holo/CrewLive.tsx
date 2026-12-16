'use client';
// CrewLive — crew call as a live journey, not a popup.
// The header pill becomes a Live Activity (avatar, name, ETA ring) that stays with you on every screen.
// Expand it and the cabin appears as a 3D floor plan you can tilt: your suite glows, and Anna's light
// travels from the galley down the aisle toward you in real time. When she arrives, the plan ripples and the phone taps twice.
import { useEffect, useState } from 'react';
import s from './holo.module.css';

export const CREW_ETA = 45; // seconds
// 1-2-1 cabin, 6 rows. Seat 1A (you) at the front left window. Galley at the back.
const ROWS = 6, COLS = [-1.6, -0.45, 0.45, 1.6];
// path: galley (back centre) → left aisle → row 1
const PATH = [{ x: 0, y: 7.4 }, { x: -1.02, y: 6.6 }, { x: -1.02, y: 0.2 }, { x: -1.35, y: 0 }];
const along = (k: number) => { // k 0..1 along PATH by length
  const seg = PATH.slice(1).map((p, i) => Math.hypot(p.x - PATH[i].x, p.y - PATH[i].y)); const tot = seg.reduce((a, b) => a + b, 0);
  let d = k * tot; for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) { const q = d / seg[i]; return { x: PATH[i].x + (PATH[i + 1].x - PATH[i].x) * q, y: PATH[i].y + (PATH[i + 1].y - PATH[i].y) * q }; } d -= seg[i]; }
  return PATH[PATH.length - 1];
};

export const useCrewClock = (since: number | null) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (since == null) return; const id = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(id); }, [since]);
  const k = since == null ? 0 : Math.min(1, (now - since) / 1000 / CREW_ETA);
  return { k, left: Math.max(0, Math.ceil(CREW_ETA * (1 - k))), arrived: since != null && k >= 1 };
};

export default function CrewLive({ k, left, arrived, tilt, onCancel }: { k: number; left: number; arrived: boolean; tilt: { x: number; y: number }; onCancel: () => void }) {
  useEffect(() => { if (arrived) try { navigator.vibrate?.([30, 80, 30]); } catch {} }, [arrived]);
  const p = along(k), U = 34; // px per unit
  const trail = Array.from({ length: 14 }, (_, i) => along(Math.max(0, k - i * 0.012)));
  return (
    <div className={s.crewLive}>
      <div className={s.plan} style={{ transform: `rotateX(${52 + tilt.x * 0.4}deg) rotateZ(${tilt.y * 0.5}deg)` }}>
        <i className={s.fuselage} />
        {Array.from({ length: ROWS }, (_, r) => COLS.map((x, c) => { const me = r === 0 && c === 0;
          return <i key={`${r}-${c}`} className={`${s.suite} ${me ? s.suiteMe : ''} ${me && arrived ? s.suiteArrived : ''}`} style={{ left: `calc(50% + ${x * U}px)`, top: `${18 + r * 1.15 * U}px` }} />; }))}
        <i className={s.galley} style={{ top: `${18 + 7.2 * U}px` }} />
        {trail.map((q, i) => <i key={i} className={s.trail} style={{ left: `calc(50% + ${q.x * U}px)`, top: `${18 + q.y * U}px`, opacity: (1 - i / 14) * 0.6, transform: `translate(-50%,-50%) scale(${1 - i / 18})` }} />)}
        <i className={s.crewDot} style={{ left: `calc(50% + ${p.x * U}px)`, top: `${18 + p.y * U}px` }}><b /></i>
      </div>
      <div className={s.crewInfo}>
        <div className={s.avatar}>A</div>
        <div><b>{arrived ? 'Anna is here' : 'Anna is on her way'}</b><span>{arrived ? 'Suite 1A' : `${left}s · from the galley`}</span></div>
        <button id="crew-cancel" onClick={onCancel}>{arrived ? 'Done' : 'Cancel'}</button>
      </div>
    </div>
  );
}
