'use client';
// Orbit — the bottom menu as a half solar system. Screens are planets on an arc around a rising "sun".
// Thumb-swipe sideways to roll the arc; the planet at the top is the screen. Tap any planet to fly there.
import { useEffect, useRef, useState } from 'react';
import s from './orbit.module.css';

const STEP = 34; // degrees between planets
const buzz = (p = 6) => { try { navigator.vibrate?.(p); } catch {} };

export default function Orbit<T extends string>({ items, current, onGo, tilt }: { items: T[]; current: T; onGo: (t: T, x?: number, y?: number) => void; tilt: { x: number; y: number } }) {
  const idx = items.indexOf(current);
  const [rot, setRot] = useState(-idx * STEP);
  const [drag, setDrag] = useState(false);
  const g = useRef<{ x: number; r: number; moved: number } | null>(null);
  const lastTick = useRef(idx);

  useEffect(() => { if (!g.current) setRot(-idx * STEP); }, [idx]);

  const nearest = (r: number) => Math.max(0, Math.min(items.length - 1, Math.round(-r / STEP)));

  return (
    <nav className={`${s.orbit} ${drag ? s.drag : ''}`} aria-label="Menu"
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); g.current = { x: e.clientX, r: rot, moved: 0 }; setDrag(true); }}
      onPointerMove={e => {
        const c = g.current; if (!c) return;
        const dx = e.clientX - c.x; c.moved = Math.max(c.moved, Math.abs(dx));
        let r = c.r + dx * 0.32;
        const min = -(items.length - 1) * STEP;
        if (r > 0) r = r * 0.35; if (r < min) r = min + (r - min) * 0.35; // rubber-band at the ends
        setRot(r);
        const n = nearest(r); if (n !== lastTick.current) { lastTick.current = n; buzz(4); }
      }}
      onPointerUp={e => {
        const c = g.current; g.current = null; setDrag(false); if (!c) return;
        if (c.moved < 6) {
          // tap: which planet?
          const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-p]') as HTMLElement | null;
          const t = el?.dataset.p as T | undefined;
          if (t && t !== current) { buzz(12); onGo(t, e.clientX, e.clientY); return; }
          setRot(-idx * STEP); return;
        }
        const n = nearest(rot); setRot(-n * STEP);
        if (items[n] !== current) { buzz(12); onGo(items[n], e.clientX, e.clientY); }
      }}
      onPointerCancel={() => { g.current = null; setDrag(false); setRot(-idx * STEP); }}>
      <span className={s.sky} style={{ transform: `translate(${tilt.x * 6}px, ${tilt.y * 4}px)` }}>
        {Array.from({ length: 22 }, (_, i) => <i key={i} style={{ left: `${(i * 47) % 100}%`, top: `${(i * 31) % 80}%`, animationDelay: `${(i % 7) * 0.4}s` }} />)}
      </span>
      <span className={s.sun} />
      <span className={s.ring} style={{ transform: `translateX(-50%) rotate(${rot * 0.5}deg)` }} />
      <span className={`${s.ring} ${s.ring2}`} style={{ transform: `translateX(-50%) rotate(${-rot * 0.3}deg)` }} />
      <span className={s.arm} style={{ transform: `rotate(${rot}deg)` }}>
        {items.map((t, i) => {
          const a = i * STEP + rot; const on = Math.abs(a) < STEP / 2;
          return (
            <span key={t} className={s.slot} style={{ transform: `rotate(${i * STEP}deg)` }}>
              <button data-p={t} id={`nav-${t.toLowerCase()}`} aria-label={t} className={`${s.planet} ${s['p' + i]} ${on ? s.on : ''}`}
                style={{ transform: `rotate(${-(i * STEP + rot)}deg) scale(${on ? 1 : Math.max(0.62, 1 - Math.abs(a) / 90)})`, opacity: Math.max(0, 1 - Math.abs(a) / 110) }}>
                <span className={s.moon} />
                <em>{t === 'Journey' ? 'Flight' : t}</em>
              </button>
            </span>
          );
        })}
      </span>
    </nav>
  );
}
