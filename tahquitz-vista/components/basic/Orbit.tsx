'use client';
// Bottom menu, two liquid styles (toggle with the small round switch):
//  • Arc  — a half circle of bubbles for the thumb. Swipe to roll; bubbles melt into the gooey "lens" at the top.
//  • Dots — the classic dots. A liquid drop springs between them (head fast, tail slow → it stretches),
//           drag your thumb along to scrub, and a ripple rings out on tap.
// Both use the same #goo filter as the bubble screen transitions.
import { useEffect, useRef, useState } from 'react';
import s from './orbit.module.css';

const STEP = 27; // degrees between arc bubbles
const GAP = 30;  // px between dots
const buzz = (p: number | number[] = 6) => { try { navigator.vibrate?.(p as any); } catch {} };
const label = (t: string) => (t === 'Journey' ? 'Flight' : t);

type P<T> = { items: T[]; current: T; onGo: (t: T, x?: number, y?: number) => void; tilt: { x: number; y: number } };

export default function Menu<T extends string>(p: P<T>) {
  const [mode, setMode] = useState<'arc' | 'dots'>('dots');
  useEffect(() => { const m = localStorage.getItem('basicMenu2'); if (m === 'dots' || m === 'arc') setMode(m); }, []);
  const flip = () => { const m = mode === 'arc' ? 'dots' : 'arc'; setMode(m); localStorage.setItem('basicMenu2', m); buzz([6, 40, 10]); };
  return (
    <>
      <div className={s.menuWrap} key={mode}>{mode === 'arc' ? <Arc {...p} /> : <Dots {...p} />}</div>
      <button id="menu-style" className={`${s.toggle} ${mode === 'dots' ? s.toggleDots : ''}`} aria-label={`Switch to ${mode === 'arc' ? 'dots' : 'arc'} menu`}
        onPointerDown={e => e.stopPropagation()} onClick={flip}>
        <span className={s.tKnob} /><i /><i /><i />
      </button>
    </>
  );
}

function Arc<T extends string>({ items, current, onGo, tilt }: P<T>) {
  const L = items.length;
  const mod = (n: number) => ((n % L) + L) % L;
  const idx = items.indexOf(current);
  const [rot, setRot] = useState(-idx * STEP);
  const [vel, setVel] = useState(0);
  const [drag, setDrag] = useState(false);
  const g = useRef<{ x: number; r: number; moved: number; lx: number } | null>(null);
  const pos = (r: number) => Math.round(-r / STEP);           // unbounded slot index
  const lastTick = useRef(pos(rot));
  // follow outside changes by the shortest way round the loop
  useEffect(() => { if (g.current) return; setRot(r => { const n = pos(r); let d = idx - mod(n); if (d > L / 2) d -= L; if (d < -L / 2) d += L; return -(n + d) * STEP; }); }, [idx]); // eslint-disable-line
  const settle = () => { setDrag(false); setVel(0); };
  const n0 = pos(rot);
  const slots = Array.from({ length: 9 }, (_, j) => n0 - 4 + j);

  return (
    <nav className={`${s.arc} ${drag ? s.drag : ''}`} aria-label="Menu"
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); g.current = { x: e.clientX, r: rot, moved: 0, lx: e.clientX }; setDrag(true); }}
      onPointerMove={e => {
        const c = g.current; if (!c) return;
        const dx = e.clientX - c.x; c.moved = Math.max(c.moved, Math.abs(dx));
        setVel(v => v * 0.6 + (e.clientX - c.lx) * 0.4); c.lx = e.clientX;
        const r = c.r + dx * 0.36;
        setRot(r);
        const n = pos(r); if (n !== lastTick.current) { lastTick.current = n; buzz(4); }
      }}
      onPointerUp={e => {
        const c = g.current; g.current = null; settle(); if (!c) return;
        if (c.moved < 6) {
          const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-n]') as HTMLElement | null;
          if (el) { const n = Number(el.dataset.n); setRot(-n * STEP); if (items[mod(n)] !== current) { buzz(12); onGo(items[mod(n)], e.clientX, e.clientY); } }
          else setRot(-n0 * STEP);
          return;
        }
        const n = pos(rot); setRot(-n * STEP);
        if (items[mod(n)] !== current) { buzz(12); onGo(items[mod(n)], e.clientX, e.clientY); }
      }}
      onPointerCancel={() => { g.current = null; settle(); setRot(-n0 * STEP); }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id="goo-arc"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b" /><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" /></filter>
      </svg>
      <span className={s.glow} style={{ transform: `translate(${tilt.y * 8}px, ${tilt.x * 4}px)` }} />
      <span className={s.track} />
      {/* gooey layer: lens + bubbles melt together */}
      <span className={`${s.goo} ${s.gooArc}`}>
        <span className={s.lens} style={{ transform: `translateX(-50%) scale(${1 + Math.min(Math.abs(vel), 24) / 30}, ${1 - Math.min(Math.abs(vel), 24) / 60})` }} />
        <span className={s.arm} style={{ transform: `rotate(${rot}deg)` }}>
          {slots.map(n => {
            const a = Math.abs(n * STEP + rot); const near = Math.max(0, 1 - a / STEP);
            return (
              <span key={n} className={s.slot} style={{ transform: `rotate(${n * STEP}deg)` }}>
                <span className={s.bub} style={{ scale: `${0.6 + near * 0.55}`, translate: `0 ${near * 12}px`, animationDelay: `${n * -0.7}s` }} />
              </span>
            );
          })}
        </span>
      </span>
      {/* hit targets + names (outside the filter so text stays crisp) */}
      <span className={s.arm} style={{ transform: `rotate(${rot}deg)` }}>
        {slots.map(n => {
          const t = items[mod(n)]; const a = n * STEP + rot; const on = Math.abs(a) < STEP / 2;
          return (
            <span key={n} className={s.slot} style={{ transform: `rotate(${n * STEP}deg)` }}>
              <button data-n={n} id={n === n0 ? `nav-${t.toLowerCase()}` : undefined} aria-label={label(t)} className={`${s.hit} ${on ? s.hitOn : ''}`} style={{ transform: `rotate(${-a}deg)` }}>
                <em>{label(t)}</em>
              </button>
            </span>
          );
        })}
      </span>
    </nav>
  );
}

function Dots<T extends string>({ items, current, onGo }: P<T>) {
  const idx = items.indexOf(current);
  const [hover, setHover] = useState<number | null>(null);
  const [finger, setFinger] = useState<number | null>(null);
  const [ripple, setRipple] = useState<{ k: number; i: number } | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const W = (items.length - 1) * GAP;
  const at = (x: number) => { const r = row.current!.getBoundingClientRect(); const lx = x - r.left - r.width / 2 + W / 2; return { lx, i: Math.max(0, Math.min(items.length - 1, Math.round(lx / GAP))) }; };
  const sel = hover ?? idx;

  return (
    <nav className={s.dotsNav} aria-label="Menu" ref={row}
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const { lx, i } = at(e.clientX); setFinger(lx); setHover(i); buzz(4); }}
      onPointerMove={e => { if (finger == null) return; const { lx, i } = at(e.clientX); setFinger(Math.max(-14, Math.min(W + 14, lx))); if (i !== hover) { setHover(i); buzz(4); } }}
      onPointerUp={e => {
        const i = hover; setFinger(null); setHover(null); if (i == null) return;
        setRipple({ k: Date.now(), i });
        if (items[i] !== current) { buzz(12); onGo(items[i], e.clientX, e.clientY); }
      }}
      onPointerCancel={() => { setFinger(null); setHover(null); }}>
      <span className={s.dName} key={items[sel]}>{label(items[sel])}</span>
      <div className={s.dRow} style={{ width: W }}>
        <span className={s.goo}>
          {items.map((t, i) => <span key={t} className={s.dDot} style={{ left: i * GAP, scale: i === sel ? '1.25' : '1' }} />)}
          <span className={s.dHead} style={{ left: sel * GAP }} />
          <span className={s.dTail} style={{ left: sel * GAP }} />
          {finger != null && <span className={s.dFinger} style={{ left: finger }} />}
        </span>
        {items.map((t, i) => <button key={t} id={`nav-${t.toLowerCase()}`} aria-label={label(t)} className={s.dHit} style={{ left: i * GAP }} />)}
        {ripple && <span key={ripple.k} className={s.dRipple} style={{ left: ripple.i * GAP }} />}
      </div>
    </nav>
  );
}
