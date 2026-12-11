'use client';
// ThumbNav — navigation that lives where the thumb already is (the "easy" zone).
// A turquoise orb sits low on the screen. Press and slide: a fan of rooms opens along the thumb's natural arc,
// the one under your thumb grows, and letting go takes you there. A plain tap opens the fan to tap instead.
// Hard-press (hold) the orb and it lifts — drag it to wherever suits your thumb (remembered).
// ⇄ flips the fan order for left-handers (remembered).
import { useEffect, useRef, useState } from 'react';
import s from './thumbnav.module.css';

const buzz = (ms: number | number[] = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const ICON: Record<string, React.ReactNode> = {
  Journey: <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16" /></>,
  Music: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.2" /></>,
  Movies: <><circle cx="12" cy="12" r="8" /><path d="M10.5 9v6l5-3z" /></>,
  Light: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>,
  Seat: <><path d="M7 4l2 10h8M9 14l-1 6M17 14v6M6 20h13" /></>,
  Play: <><circle cx="12" cy="12" r="8" /><path d="M12 7a5 5 0 1 1-4.6 3" /><circle cx="12" cy="12" r="1.6" /></>,
};
const LABEL: Record<string, string> = { Journey: 'Flight', Music: 'Music', Movies: 'Movies', Light: 'Light', Seat: 'Seat', Play: 'Play' };

// bokeh motes that float between the receding room and the menu, for depth
const MOTES = Array.from({ length: 22 }, (_, i) => ({ x: (i * 47) % 100, y: 8 + ((i * 71) % 70), r: 3 + ((i * 13) % 5) * (i % 4 === 0 ? 7 : 2), b: i % 4 === 0 ? 6 : (i % 3), d: (i % 7) * 0.09, z: (i % 5) / 4 }));
const R = 152, HOLD = 480;

export default function ThumbNav<T extends string>({ items, current, onGo, onOpen }: { items: T[]; current: T; onGo: (t: T, x?: number, y?: number) => void; onOpen?: (o: boolean) => void }) {
  const [open, setOpenRaw] = useState(false);
  const setOpen = (o: boolean) => { setOpenRaw(o); onOpen?.(o); };
  const [hot, setHot] = useState<number | null>(null);
  const [left, setLeft] = useState(false);
  const [size, setSize] = useState({ w: 380, h: 800 });
  const [orb, setOrb] = useState<{ x: number; y: number } | null>(null); // fractions of the screen; null = default spot
  const [lift, setLift] = useState(false); // orb is being moved
  const root = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; moved: boolean; was: boolean; timer: any; id: number } | null>(null);
  const lastPick = useRef(0);

  useEffect(() => {
    setLeft(localStorage.getItem('pulseHand') === 'left');
    try { const o = JSON.parse(localStorage.getItem('pulseOrb') || 'null'); if (o && typeof o.x === 'number') setOrb(o); } catch {}
    const el = root.current!; const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);

  // orb centre in px (clamped so the orb and its fan stay reachable)
  const clampPos = (x: number, y: number) => ({ x: Math.max(44, Math.min(size.w - 44, x)), y: Math.max(190, Math.min(size.h - 56, y)) });
  const O = clampPos(orb ? orb.x * size.w : size.w * (left ? 0.58 : 0.42), orb ? orb.y * size.h : size.h - 120);
  // the fan always opens toward the middle of the screen, so it never runs off an edge
  const dir = Math.atan2(size.w / 2 - O.x, O.y - size.h * 0.45) * 0.85; // radians from straight up
  // preferred: turned counter-clockwise toward the thumb at full radius; on narrow screens ease the turn, then the radius, until it all fits
  const raw = (i: number, rot: number, rr: number) => { const k = left ? items.length - 1 - i : i; const a = dir + rot + (-78 + (k / (items.length - 1)) * 156) * Math.PI / 180; return { x: Math.sin(a) * rr, y: -Math.cos(a) * rr * 0.92 }; };
  const fits = (rot: number, rr: number) => items.every((_, i) => { const p = raw(i, rot, rr); const x = O.x + p.x, y = O.y + p.y; return x > 40 && x < size.w - 40 && y > 40 && y < size.h - 40; });
  let fitRot = 0, fitR = R; search: for (const rr of [R, 140, 128, 116, 104]) for (const f of [1, 0.75, 0.5, 0.25, 0, -0.25, -0.5]) { const rot = (left ? 0.44 : -0.44) * f; if (fits(rot, rr)) { fitRot = rot; fitR = rr; break search; } fitR = rr; }
  const pos = (i: number) => raw(i, fitRot, fitR);
  const tapStart = useRef<{ x: number; y: number } | null>(null);
  // which item covers this point: its 56px circle (+ a little slack) or the label right under it
  const tapHit = (cx: number, cy: number) => {
    const r = root.current!.getBoundingClientRect(); let best: number | null = null, bd = Infinity;
    items.forEach((_, i) => { const p = pos(i); const dx = cx - (r.left + O.x + p.x), dy = cy - (r.top + O.y + p.y);
      const inCircle = dx * dx + dy * dy < 38 * 38, inLabel = Math.abs(dx) < 36 && dy > 0 && dy < 54;
      if (inCircle || inLabel) { const d = dx * dx + (dy > 0 ? Math.max(0, dy - 26) : dy) ** 2; if (d < bd) { bd = d; best = i; } } });
    return best;
  };
  const nearest = (cx: number, cy: number) => {
    const r = root.current!.getBoundingClientRect(); const ox = r.left + O.x, oy = r.top + O.y;
    let best: number | null = null, bd = 60 * 60;
    items.forEach((_, i) => { const p = pos(i); const d = (ox + p.x - cx) ** 2 + (oy + p.y - cy) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const close = () => { setOpen(false); setHot(null); };
  // one pick per tap, whichever of click / touchend arrives first (iOS Safari can drop one of them)
  const pick = (t: T, x?: number, y?: number) => { const now = Date.now(); if (now - lastPick.current < 400) return; lastPick.current = now; close(); onGo(t, x, y); };
  const flipDir = { x: -Math.sin(dir) * 0, y: 0 };
  const fx = O.x + Math.sin(dir) * 210 + flipDir.x, fy = O.y - Math.cos(dir) * 210;

  return (
    <div ref={root} className={`${s.nav} ${open ? s.open : ''} ${lift ? s.lift : ''}`} style={{ ['--ox' as any]: `${O.x}px`, ['--oy' as any]: `${O.y}px` }}
      onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
      {open && <div className={s.scrim} onPointerDown={e => { tapStart.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={e => {
          // one layer catches every tap, then we decide by geometry which room's icon OR label was touched
          const st = tapStart.current; tapStart.current = null; if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 24) return;
          const i = tapHit(e.clientX, e.clientY); if (i != null) pick(items[i], e.clientX, e.clientY); else close();
        }} />}
      <div className={s.motes} aria-hidden>{MOTES.map((m, i) => <i key={i} style={{ left: `${m.x}%`, top: `${m.y}%`, width: m.r, height: m.r, filter: `blur(${m.b}px)`, transitionDelay: `${m.d}s`, ['--z' as any]: m.z }} />)}</div>
      <div className={s.arcTrack} style={{ left: O.x - fitR, top: O.y - fitR, width: fitR * 2, height: fitR * 2 }} /><span className={s.ripple} /><span className={`${s.ripple} ${s.ripple2}`} />
      {items.map((t, i) => { const p = pos(i); return (
        <button key={t} id={`nav-${t.toLowerCase()}`} type="button" className={`${s.item} ${current === t ? s.on : ''} ${hot === i ? s.hot : ''}`}
          style={{ ['--x' as any]: `${p.x}px`, ['--y' as any]: `${p.y}px`, ['--d' as any]: `${[0, 1.7, 0.6, 2.9, 1.1][i % 5]}s`, ['--dur' as any]: `${[4.2, 5.6, 4.9, 6.3, 5.1][i % 5]}s`, transitionDelay: open ? `${i * 35}ms` : `${(items.length - i) * 20}ms` }}
          tabIndex={open ? 0 : -1} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') pick(t); }}
          aria-label={LABEL[t] ?? t}>
          <svg viewBox="0 0 24 24">{ICON[t]}</svg><span>{LABEL[t] ?? t}</span>
        </button>); })}
      <button type="button" className={s.flip} style={{ left: fx - 14, top: fy - 14 }} onClick={() => { const v = !left; setLeft(v); localStorage.setItem('pulseHand', v ? 'left' : 'right'); buzz(); }} aria-label="Switch hand">⇄</button>
      <button id="nav-orb" type="button" className={s.orb} aria-expanded={open} aria-label="Rooms (hold to move)"
        onContextMenu={e => e.preventDefault()}
        onPointerDown={e => {
          const el = e.currentTarget as Element; el.setPointerCapture?.(e.pointerId);
          const p = { x: e.clientX, y: e.clientY, moved: false, was: open, id: e.pointerId, timer: 0 as any };
          // hold still → lift the orb so it can be moved
          p.timer = setTimeout(() => { if (press.current === p && !p.moved) { setLift(true); close(); buzz([12, 40, 12]); } }, HOLD);
          press.current = p; if (!open) setOpen(true); buzz(10);
        }}
        onPointerMove={e => {
          const p = press.current; if (!p) return;
          if (lift) { const r = root.current!.getBoundingClientRect(); setOrb({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }); return; }
          if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 14) { p.moved = true; clearTimeout(p.timer); }
          if (p.moved) { const n = nearest(e.clientX, e.clientY); if (n !== hot) { setHot(n); if (n != null) buzz(4); } }
        }}
        onPointerUp={e => {
          const p = press.current; press.current = null; if (p) clearTimeout(p.timer);
          try { (e.currentTarget as Element).releasePointerCapture?.(e.pointerId); } catch {}
          if (lift) { setLift(false); const c = clampPos(O.x, O.y); const v = { x: c.x / size.w, y: c.y / size.h }; setOrb(v); localStorage.setItem('pulseOrb', JSON.stringify(v)); buzz(14); return; }
          if (p?.moved) { if (hot != null) pick(items[hot], e.clientX, e.clientY); else close(); }
          else if (p?.was) close();
        }}
        onPointerCancel={() => { const p = press.current; if (p) clearTimeout(p.timer); press.current = null; if (lift) setLift(false); }}
        onDoubleClick={() => { setOrb(null); localStorage.removeItem('pulseOrb'); }}>
        <span className={s.orbIcon}><svg viewBox="0 0 24 24">{ICON[current]}</svg></span>
      </button>
    </div>
  );
}
