'use client';
// ThumbNav — navigation that lives where the thumb already is (bottom corner, the "easy" zone).
// A turquoise orb sits in the corner. Press and slide: a fan of rooms opens along the thumb's natural arc,
// the one under your thumb grows, and letting go takes you there. A plain tap opens the fan to tap instead.
// ⇄ flips everything to the other corner for left-handers (remembered).
import { useEffect, useRef, useState } from 'react';
import s from './thumbnav.module.css';

const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const ICON: Record<string, React.ReactNode> = {
  Journey: <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16" /></>,
  Music: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.2" /></>,
  Movies: <><rect x="4" y="6" width="16" height="12" rx="2" /><path d="M10.5 9.5v5l4-2.5z" /></>,
  Light: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>,
  Seat: <><path d="M7 4l2 10h8M9 14l-1 6M17 14v6M6 20h13" /></>,
};
const LABEL: Record<string, string> = { Journey: 'Flight', Music: 'Music', Movies: 'Movies', Light: 'Light', Seat: 'Seat' };

export default function ThumbNav<T extends string>({ items, current, onGo }: { items: T[]; current: T; onGo: (t: T, x?: number, y?: number) => void }) {
  const [open, setOpen] = useState(false);
  const [hot, setHot] = useState<number | null>(null);
  const [left, setLeft] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  useEffect(() => { setLeft(localStorage.getItem('pulseHand') === 'left'); }, []);

  // positions on a quarter arc around the corner orb (degrees from straight up, sweeping toward the screen centre)
  // orb sits in the easy zone (lower middle, a little toward the holding hand's opposite side); rooms fan out above it
  const R = 118;
  const pos = (i: number) => { const a = (-78 + (i / (items.length - 1)) * 156) * Math.PI / 180; return { x: (left ? -1 : 1) * Math.sin(a) * R, y: -Math.cos(a) * R * 0.92 }; };
  const nearest = (cx: number, cy: number) => {
    const r = root.current!.getBoundingClientRect(); const ox = r.left + r.width * (left ? 0.58 : 0.42), oy = r.bottom - 120;
    let best: number | null = null, bd = 60 * 60;
    items.forEach((_, i) => { const p = pos(i); const d = (ox + p.x - cx) ** 2 + (oy + p.y - cy) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  };

  return (
    <div ref={root} className={`${s.nav} ${left ? s.left : ''} ${open ? s.open : ''}`} onPointerDown={e => e.stopPropagation()}>
      {open && <div className={s.scrim} onClick={() => { setOpen(false); setHot(null); }} />}
      <div className={s.arcTrack} /><span className={s.ripple} /><span className={`${s.ripple} ${s.ripple2}`} />
      {items.map((t, i) => { const p = pos(i); return (
        <button key={t} id={`nav-${t.toLowerCase()}`} className={`${s.item} ${current === t ? s.on : ''} ${hot === i ? s.hot : ''}`}
          style={{ ['--x' as any]: `${p.x}px`, ['--y' as any]: `${p.y}px`, ['--d' as any]: `${i * 0.35}s`, transitionDelay: open ? `${i * 35}ms` : `${(items.length - i) * 20}ms` }}
          onClick={e => { setOpen(false); setHot(null); onGo(t, e.clientX, e.clientY); }} aria-label={LABEL[t] ?? t}>
          <svg viewBox="0 0 24 24">{ICON[t]}</svg><span>{LABEL[t] ?? t}</span>
        </button>); })}
      <button className={s.flip} onClick={() => { const v = !left; setLeft(v); localStorage.setItem('pulseHand', v ? 'left' : 'right'); buzz(); }} aria-label="Switch hand">⇄</button>
      <button id="nav-orb" className={s.orb} aria-expanded={open} aria-label="Rooms"
        onPointerDown={e => { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); press.current = { x: e.clientX, y: e.clientY, moved: false }; setOpen(true); buzz(10); }}
        onPointerMove={e => { const p = press.current; if (!p) return; if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 14) p.moved = true; if (p.moved) { const n = nearest(e.clientX, e.clientY); if (n !== hot) { setHot(n); if (n != null) buzz(4); } } }}
        onPointerUp={e => { const p = press.current; press.current = null; if (p?.moved) { if (hot != null) onGo(items[hot], e.clientX, e.clientY); setOpen(false); setHot(null); } }}>
        <span className={s.orbIcon}><svg viewBox="0 0 24 24">{ICON[current]}</svg></span>
      </button>
    </div>
  );
}
