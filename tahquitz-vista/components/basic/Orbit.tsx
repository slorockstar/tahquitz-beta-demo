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

type Hold = { start: (t: string, x: number, y: number) => void; move: (x: number, y: number) => void; end: (x: number, y: number) => void; active: () => boolean };
type P<T> = { items: T[]; current: T; onGo: (t: T, x?: number, y?: number) => void; tilt: { x: number; y: number }; onShortcut?: (id: string) => void; hold?: Hold };

// hard-press shortcuts per menu item
const SHORTCUTS: Record<string, [string, string][]> = {
  Journey: [['crew', 'Call crew'], ['calm', 'Rest mode'], ['dnd', 'Do not disturb'], ['arrival', 'Arrival info'], ['mute', 'Mute']],
  Music: [['pause', 'Play / pause'], ['skip', 'Skip'], ['mute', 'Mute'], ['vol+', 'Louder'], ['player', 'Now playing']],
  Movies: [['pause', 'Play / pause'], ['skip15', '+15 s'], ['subs', 'Subtitles'], ['tv', 'TV'], ['games', 'Games'], ['mute', 'Mute']],
  Light: [['read', 'Reading light'], ['dim', 'Dim'], ['lightoff', 'Lights off'], ['ambient', 'Ambient']],
  Seat: [['Bed', 'Bed'], ['Relax', 'Relax'], ['Take-off', 'Upright'], ['massage', 'Massage']],
};

export default function Menu<T extends string>(p: P<T>) {
  const [mode, setMode] = useState<'arc' | 'dots'>('dots');
  useEffect(() => { const m = localStorage.getItem('basicMenu2'); if (m === 'dots' || m === 'arc') setMode(m); }, []);
  const flip = () => { const m = mode === 'arc' ? 'dots' : 'arc'; setMode(m); localStorage.setItem('basicMenu2', m); buzz([6, 40, 10]); };
  const [burst, setBurst] = useState<null | { t: string; x: number; y: number; hot: number }>(null);
  const layer = useRef<HTMLDivElement>(null);
  const bRef = useRef(burst); bRef.current = burst;
  const nodes = (b: { t: string; x: number; y: number }) => {
    const list = SHORTCUTS[b.t] || []; const r = layer.current?.getBoundingClientRect(); if (!r) return [];
    const ox = b.x - r.left, oy = b.y - r.top; const n = list.length;
    return list.map(([id, name], i) => {
      const a = (-160 + (140 * i) / Math.max(1, n - 1)) * Math.PI / 180, rad = 118 + (i % 2) * 34;
      const x = Math.max(44, Math.min(r.width - 44, ox + Math.cos(a) * rad)), y = oy + Math.sin(a) * rad;
      return { id, name, x, y, ox, oy };
    });
  };
  const hotAt = (x: number, y: number) => { const b = bRef.current; if (!b) return -1; const r = layer.current!.getBoundingClientRect(); let best = -1, bd = 40; nodes(b).forEach((q, i) => { const d = Math.hypot(q.x - (x - r.left), q.y - (y - r.top)); if (d < bd) { bd = d; best = i; } }); return best; };
  const fire = (i: number) => { const b = bRef.current; if (!b) return; const q = nodes(b)[i]; setBurst(null); if (q) { buzz([10, 30, 16]); p.onShortcut?.(q.id); } };
  const hold: Hold = {
    start: (t, x, y) => { buzz([8, 20, 24]); setBurst({ t, x, y, hot: -1 }); },
    move: (x, y) => { const h = hotAt(x, y); if (bRef.current && h !== bRef.current.hot) { if (h >= 0) buzz(5); setBurst({ ...bRef.current, hot: h }); } },
    end: (x, y) => { const h = hotAt(x, y); if (h >= 0) fire(h); /* else keep open for a tap */ },
    active: () => !!bRef.current,
  };
  const bn = burst ? nodes(burst) : [];
  return (
    <>
      <div ref={layer} className={`${s.burst} ${burst ? s.burstOn : ''}`} onPointerDown={e => { e.stopPropagation(); const h = hotAt(e.clientX, e.clientY); if (h >= 0) fire(h); else setBurst(null); }}>
        {burst && (
          <>
            <svg className={s.bLines} width="100%" height="100%">
              {bn.map((q, i) => {
                const mx = (q.ox + q.x) / 2 + (q.y - q.oy) * 0.18, my = (q.oy + q.y) / 2 - (q.x - q.ox) * 0.18;
                return <path key={q.id} d={`M${q.ox},${q.oy} Q${mx},${my} ${q.x},${q.y}`} className={`${s.bLine} ${burst.hot === i ? s.bLineHot : ''}`} style={{ animationDelay: `${i * 40}ms` }} />;
              })}
            </svg>
            <span className={s.bCore} style={{ left: bn[0]?.ox, top: bn[0]?.oy }} />
            {bn.map((q, i) => (
              <span key={q.id} className={`${s.bNode} ${burst.hot === i ? s.bHot : ''}`} style={{ left: q.x, top: q.y, ['--fx' as any]: `${q.ox - q.x}px`, ['--fy' as any]: `${q.oy - q.y}px`, animationDelay: `${i * 45}ms` }}>
                <i /><em>{q.name}</em>
              </span>
            ))}
          </>
        )}
      </div>
      <div className={s.menuWrap} key={mode}>{mode === 'arc' ? <Arc {...p} hold={hold} /> : <Dots {...p} hold={hold} />}</div>
      <button id="menu-style" className={`${s.toggle} ${mode === 'dots' ? s.toggleDots : ''}`} aria-label={`Switch to ${mode === 'arc' ? 'dots' : 'arc'} menu`}
        onPointerDown={e => e.stopPropagation()} onClick={flip}>
        <span className={s.tKnob} /><i /><i /><i />
      </button>
    </>
  );
}

function Arc<T extends string>({ items, current, onGo, tilt, hold }: P<T>) {
  const pressT = useRef<any>(0);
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
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); g.current = { x: e.clientX, r: rot, moved: 0, lx: e.clientX }; setDrag(true);
        const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-n]') as HTMLElement | null;
        const tt = el ? items[mod(Number(el.dataset.n))] : current; const cx = e.clientX, cy = e.clientY;
        clearTimeout(pressT.current); pressT.current = setTimeout(() => { if (g.current && g.current.moved < 8) { hold?.start(tt, cx, cy); } }, 480); }}
      onPointerMove={e => {
        const c = g.current; if (!c) return;
        if (hold?.active()) { hold.move(e.clientX, e.clientY); return; }
        const dx = e.clientX - c.x; c.moved = Math.max(c.moved, Math.abs(dx));
        setVel(v => v * 0.6 + (e.clientX - c.lx) * 0.4); c.lx = e.clientX;
        const r = c.r + dx * 0.36;
        setRot(r);
        const n = pos(r); if (n !== lastTick.current) { lastTick.current = n; buzz(4); }
      }}
      onPointerUp={e => {
        const c = g.current; g.current = null; settle(); clearTimeout(pressT.current); if (!c) return;
        if (hold?.active()) { hold.end(e.clientX, e.clientY); setRot(-n0 * STEP); return; }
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

function Dots<T extends string>({ items, current, onGo, hold }: P<T>) {
  const pressT = useRef<any>(0); const moved = useRef(0); const sx = useRef(0);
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
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const { lx, i } = at(e.clientX); setFinger(lx); setHover(i); buzz(4); moved.current = 0; sx.current = e.clientX; const cx = e.clientX, cy = e.clientY;
        clearTimeout(pressT.current); pressT.current = setTimeout(() => { if (moved.current < 8) { setFinger(null); hold?.start(items[i], cx, cy); } }, 480); }}
      onPointerMove={e => { if (hold?.active()) { hold.move(e.clientX, e.clientY); return; } if (finger == null) return; moved.current = Math.max(moved.current, Math.abs(e.clientX - sx.current)); const { lx, i } = at(e.clientX); setFinger(Math.max(-14, Math.min(W + 14, lx))); if (i !== hover) { setHover(i); buzz(4); } }}
      onPointerUp={e => {
        clearTimeout(pressT.current);
        if (hold?.active()) { setFinger(null); setHover(null); hold.end(e.clientX, e.clientY); return; }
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
