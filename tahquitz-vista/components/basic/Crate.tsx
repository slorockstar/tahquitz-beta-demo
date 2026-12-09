'use client';
// Record crate, inspired by the "spine wall → dig the bin → pull the record" pattern.
// 1. Spines: every sleeve touching, curved around a cylinder. Drag sideways to scroll.
// 2. Pinch out (or tap): spines swing into angled covers you dig through; tilt adds the 4th dimension.
// 3. Tap the front cover: it lifts out, the disc slides from the sleeve, details on tabs.
import { useEffect, useRef, useState } from 'react';
import s from './crate.module.css';
import Deck from './Deck';

export type CrateItem = { id: string; art: string; title: string; sub: string; tags: string[]; facts: [string, string][]; notes: string[]; cta: string };
type Mode = 'spines' | 'fan' | 'detail';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };

export default function Crate({ items, tilt, kind, wide = false, onPlay, onCompact, nowId, playing = false, onToggle, onSeek }: { items: CrateItem[]; tilt: { x: number; y: number }; kind: 'Music' | 'Movies'; wide?: boolean; onPlay?: (i: number) => void; onCompact?: (v: boolean) => void; nowId?: string; playing?: boolean; onToggle?: (i: number, play: boolean) => void; onSeek?: (sec: number) => void }) {
  const [mode, setMode] = useState<Mode>('spines');
  const [pos, setPos] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState(0);
  const [peek, setPeek] = useState(false);
  const [infoY, setInfoY] = useState(0);
  const [spread, setSpread] = useState(1); // pinch widens the bin
  const k = mode === 'detail' ? clamp(infoY / 160, 0, 1) : 0;
  const press = useRef<any>(0);
  const g = useRef({ pts: new Map<number, { x: number; y: number }>(), d0: 0, x: 0, p0: 0, moved: 0, v: 0, t: 0 });
  const raf = useRef(0);
  const lastTick = useRef(0);
  const max = items.length - 1;
  const vhs = kind === 'Movies';
  const COVER = vhs ? (wide ? 104 : 116) : (wide ? 170 : 190), HGT = vhs ? (wide ? 180 : 200) : COVER;
  const DEPTH = vhs ? 26 : 9;                         // box thickness → what you see as the spine
  const SPINE = DEPTH + (vhs ? 10 : 4), R = wide ? 520 : 260;
  const SP = mode === 'spines' ? SPINE : (vhs ? 60 : 46) * spread; // px per item while dragging
  const idx = clamp(Math.round(pos), 0, max);
  const cur = items[idx];

  // tick haptic as each sleeve passes the centre
  useEffect(() => { if (idx !== lastTick.current) { lastTick.current = idx; buzz(4); } }, [idx]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // once you start digging, the screen title compresses to give the crate more room
  const active = mode !== 'spines' || pos > 0.5;
  useEffect(() => { onCompact?.(active); }, [active]); // eslint-disable-line

  const glide = (from: number, v: number) => {
    cancelAnimationFrame(raf.current);
    let p = from, vel = v;
    const run = () => {
      vel *= 0.92; p = clamp(p + vel, 0, max);
      const target = Math.round(p);
      if (Math.abs(vel) < 0.02) { p += (target - p) * 0.25; if (Math.abs(target - p) < 0.002) { setPos(target); return; } }
      setPos(p); raf.current = requestAnimationFrame(run);
    };
    raf.current = requestAnimationFrame(run);
  };

  const dist = () => { const [a, b] = [...g.current.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const down = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const c = g.current;
    c.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cancelAnimationFrame(raf.current);
    if (c.pts.size === 1) { c.x = e.clientX; c.p0 = pos; c.moved = 0; c.v = 0; c.t = performance.now(); setDragging(true);
      clearTimeout(press.current); if (mode !== 'detail') press.current = setTimeout(() => { if (c.moved < 2) { setPeek(true); buzz(18); } }, 430); }
    if (c.pts.size === 2) { c.d0 = dist(); clearTimeout(press.current); }
  };
  const move = (e: React.PointerEvent) => {
    const c = g.current;
    if (!c.pts.has(e.pointerId)) return;
    const prev = c.pts.get(e.pointerId)!;
    c.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (c.pts.size === 2) {
      const d = dist();
      c.moved = 99;
      if (mode === 'fan') {
        // pinching in the fan widens / tightens the gaps live; pinch fully closed returns to the spine wall
        const ns = clamp(spread * (d / c.d0), 0.7, 2.4); c.d0 = d;
        if (ns <= 0.72 && d < 80) { setMode('spines'); setSpread(1); buzz(14); return; }
        if (Math.floor(ns * 5) !== Math.floor(spread * 5)) buzz(3);
        setSpread(ns); return;
      }
      if (d - c.d0 > 40) { if (mode === 'spines') { setMode('fan'); setSpread(1.2); buzz(20); } c.d0 = d; }
      else if (c.d0 - d > 40) { if (mode === 'detail') setMode('fan'); buzz(14); c.d0 = d; }
      return;
    }
    if (mode === 'detail' || peek) return;
    const dx = e.clientX - c.x;
    if (Math.abs(dx) > 4) c.moved++;
    const now = performance.now();
    c.v = (-(e.clientX - prev.x) / SP) / Math.max(1, (now - c.t) / 16);
    c.t = now;
    setPos(clamp(c.p0 - dx / SP, -0.4, max + 0.4));
  };
  const up = (e: React.PointerEvent, hit?: number) => {
    e.stopPropagation();
    const c = g.current;
    const single = c.pts.size === 1;
    c.pts.delete(e.pointerId);
    clearTimeout(press.current);
    if (c.pts.size) return;
    setDragging(false);
    if (peek) { setPeek(false); return; }
    if (single && c.moved < 2) {
      // tap
      if (mode === 'spines') { if (hit != null) setPos(hit); setMode('fan'); buzz(18); }
      else if (mode === 'fan') { if (hit != null && hit !== idx) { cancelAnimationFrame(raf.current); setPos(hit); } else { setMode('detail'); setTab(0); setInfoY(0); buzz(22); } }
      return;
    }
    glide(pos, c.v * 1.4);
  };

  const flip = clamp(tilt.y * 0.9, -35, 35); // 4D: tilt swings every box
  const lean = clamp(tilt.x * 0.35, -14, 14);

  return (
    <div className={`${s.wrap} ${s[mode]} ${wide ? s.wide : ''} ${vhs ? s.vhs : ''}`}>
      <div className={s.stage} style={mode === 'detail' ? ({ ['--k' as any]: k, height: 250 - 140 * k } as any) : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={e => up(e)} onPointerCancel={e => up(e)}
        onWheel={e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; setPos(p => clamp(p + d / (SP * 3), 0, max)); clearTimeout((g.current as any).w); (g.current as any).w = setTimeout(() => glide(pos, 0), 120); }}>
        {items.map((it, i) => {
          const d = i - pos;
          let t = '', z = 0, op = 1;
          if (mode === 'spines') {
            if (Math.abs(d) > (wide ? 40 : 24)) return null;
            const x = d * SPINE, a = x / R;
            // box turned so its spine faces you; tilt lets you peek at the covers
            t = `translateX(${R * Math.sin(a)}px) translateZ(${R * Math.cos(a) - R}px) rotateX(${lean}deg) rotateY(${90 + a * 57.3 + flip * 0.9}deg)`;
            z = 100 - Math.abs(Math.round(d));
          } else {
            if (Math.abs(d) > (wide ? 12 : 9)) return null;
            const sign = Math.sign(d) || 0, ad = Math.abs(d);
            const near = Math.min(ad, 1);
            const x = (d * (wide ? 44 : vhs ? 46 : 30) + sign * near * (wide ? 110 : vhs ? 92 : 70)) * (mode === 'fan' ? spread : 1);
            const ry = (mode === 'detail' ? flip * 0.35 : -sign * near * 62 + flip * (1 - near * 0.4));
            const tz = mode === 'detail' ? 0 : (1 - near) * 70 - ad * 8;
            t = `translateX(${x}px) translateZ(${tz}px) rotateX(${mode === 'detail' ? lean * 0.4 : lean}deg) rotateY(${ry}deg)`;
            z = 100 - Math.round(ad * 2);
            if (mode === 'detail' && Math.round(d) !== 0) op = 0;
          }
          const isCur = Math.round(d) === 0;
          return (
            <div key={it.id} className={`${s.sleeve} ${isCur ? s.cur : ''}`}
              onPointerUp={e => up(e, i)}
              style={{ transform: t, zIndex: z, opacity: op, width: COVER, height: HGT, marginLeft: -COVER / 2, transition: dragging ? 'none' : undefined, ['--art' as any]: `url("${it.art}")`, ['--d' as any]: `${DEPTH}px`, ['--w' as any]: `${COVER}px` }}>
              <span className={s.cover} />
              <span className={s.back}><b>{it.title}</b><i>{it.notes.slice(1, 6).map(n => n.replace(/^\d+\.\s*/, '').split('   ')[0]).join(' · ')}</i></span>
              <span className={`${s.spine} ${s.spineL}`}><b>{it.title}</b><i>{it.sub.split(' · ')[0]}</i></span>
              <span className={`${s.spine} ${s.spineR}`}><b>{it.title}</b></span>
              <span className={s.lid} />
            </div>
          );
        })}
        {mode === 'detail' && cur && (
          <div className={s.heroTitle} style={{ opacity: clamp((k - 0.45) * 2.2, 0, 1), transform: `translateX(${(1 - k) * 30}px)` }}>
            <b>{cur.title}</b><span>{cur.sub}</span>
          </div>
        )}
        {mode === 'detail' && cur && (
          <Deck key={cur.id} kind={kind} art={cur.art} k={k} playing={playing && nowId === cur.id}
            onToggle={p => onToggle?.(idx, p)} onSeek={onSeek} />
        )}
      </div>

      {peek && cur && (
        <div className={s.peek}>
          <div className={s.peekArt} style={{ backgroundImage: `url("${cur.art}")` }} />
          <div className={s.peekInfo}>
            <span className={s.eq}>{[0, 1, 2, 3].map(k => <i key={k} style={{ animationDelay: `${k * 0.15}s` }} />)}</span>
            <div><b>{kind === 'Music' ? 'Previewing' : 'Trailer'}</b> · {kind === 'Music' ? cur.notes[1]?.replace(/^\d+\.\s*/, '').split('   ')[0] : cur.title}</div>
          </div>
          <span className={s.peekBar} />
        </div>
      )}

      {mode === 'detail' && cur ? (
        <div className={s.info} key={cur.id} onPointerDown={e => e.stopPropagation()} onScroll={e => setInfoY((e.currentTarget as HTMLDivElement).scrollTop)}>
          <div className={s.dTitle}>{cur.title}</div>
          <div className={s.dSub}>{cur.sub}</div>
          <div className={s.tags}>{cur.tags.map(t => <span key={t}>{t}</span>)}</div>
          <div className={s.actions}>
            <button id="crate-play" className={s.primary} onClick={() => { buzz(30); if (nowId === cur.id) onToggle?.(idx, !playing); else onPlay?.(idx); }}>{nowId === cur.id && playing ? 'Pause' : cur.cta}</button>
            <button className={s.ghost} onClick={() => { setMode('fan'); buzz(); }}>Back to crate</button>
          </div>
          <div className={s.tabs}>
            {[kind === 'Music' ? 'Tracks' : 'Cast', 'About', 'Details'].map((n, k) => (
              <button key={n} className={tab === k ? s.tabOn : ''} onClick={() => { setTab(k); buzz(); }}>{n}</button>
            ))}
          </div>
          <div className={s.panel} key={tab}>
            {tab === 0 && cur.notes.slice(1).map((n, k) => {
              const [name, time] = n.split('   ');
              return kind === 'Music'
                ? <button key={k} className={`${s.row} ${s.track}`} onClick={() => { buzz(14); onPlay?.(idx); }}><span><i>{k + 1}</i>{name.replace(/^\d+\.\s*/, '')}</span><b>{time}</b></button>
                : <div key={k} className={s.row}><span>{name}</span></div>;
            })}
            {tab === 1 && <p>{cur.notes[0]}</p>}
            {tab === 2 && cur.facts.map(([k, v]) => <div key={k} className={s.row}><span>{k}</span><b>{v}</b></div>)}
          </div>
        </div>
      ) : (
        <div className={s.caption} key={mode + idx}>
          <div className={s.cTitle}>{cur?.title}</div>
          <div className={s.cSub}>{mode === 'spines' ? 'Drag the spines · pinch out to dig in' : 'Dig through · tilt to look · tap to pull out'}</div>
        </div>
      )}
    </div>
  );
}
