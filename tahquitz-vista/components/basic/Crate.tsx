'use client';
// Record crate, inspired by the "spine wall → dig the bin → pull the record" pattern.
// 1. Spines: every sleeve touching, curved around a cylinder. Drag sideways to scroll.
// 2. Pinch out (or tap): spines swing into angled covers you dig through; tilt adds the 4th dimension.
// 3. Tap the front cover: it lifts out, the disc slides from the sleeve, details on tabs.
import { useEffect, useRef, useState } from 'react';
import s from './crate.module.css';

export type CrateItem = { id: string; art: string; title: string; sub: string; tags: string[]; facts: [string, string][]; notes: string[]; cta: string };
type Mode = 'spines' | 'fan' | 'detail';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };

export default function Crate({ items, tilt, kind, wide = false, onPlay, onCompact, scrollY = 0 }: { items: CrateItem[]; tilt: { x: number; y: number }; kind: 'Music' | 'Movies'; wide?: boolean; onPlay?: (i: number) => void; onCompact?: (v: boolean) => void; scrollY?: number }) {
  const [mode, setMode] = useState<Mode>('spines');
  const [pos, setPos] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState(0);
  const [peek, setPeek] = useState(false);
  const press = useRef<any>(0);
  const g = useRef({ pts: new Map<number, { x: number; y: number }>(), d0: 0, x: 0, p0: 0, moved: 0, v: 0, t: 0 });
  const raf = useRef(0);
  const lastTick = useRef(0);
  const max = items.length - 1;
  const SPINE = wide ? 18 : 15, COVER = wide ? 170 : 190, R = wide ? 520 : 260;
  const SP = mode === 'spines' ? SPINE : 46; // px per item while dragging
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
      if (d - c.d0 > 40) { if (mode === 'spines') { setMode('fan'); buzz(20); } c.d0 = d; c.moved = 99; }
      else if (c.d0 - d > 40) { if (mode === 'detail') setMode('fan'); else if (mode === 'fan') setMode('spines'); buzz(14); c.d0 = d; c.moved = 99; }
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
      else if (mode === 'fan') { if (hit != null && hit !== idx) { cancelAnimationFrame(raf.current); setPos(hit); } else { setMode('detail'); setTab(0); buzz(22); } }
      return;
    }
    glide(pos, c.v * 1.4);
  };

  const flip = clamp(tilt.y * 0.9, -35, 35); // 4D: tilt swings the bin

  return (
    <div className={`${s.wrap} ${s[mode]} ${wide ? s.wide : ''}`}>
      <div className={s.stage} style={mode === 'detail' ? ({ ['--k' as any]: clamp(scrollY / 200, 0, 1), height: 300 - 196 * clamp(scrollY / 200, 0, 1) } as any) : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={e => up(e)} onPointerCancel={e => up(e)}
        onWheel={e => { const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; setPos(p => clamp(p + d / (SP * 3), 0, max)); clearTimeout((g.current as any).w); (g.current as any).w = setTimeout(() => glide(pos, 0), 120); }}>
        {items.map((it, i) => {
          const d = i - pos;
          let t = '', z = 0, op = 1, w = 0;
          if (mode === 'spines') {
            if (Math.abs(d) > (wide ? 40 : 24)) return null;
            const x = d * SPINE, a = x / R;
            t = `translateX(${R * Math.sin(a)}px) translateZ(${R * Math.cos(a) - R}px) rotateY(${a * 57.3 + flip * 0.3}deg)`;
            z = 100 - Math.abs(Math.round(d)); w = SPINE;
          } else {
            if (Math.abs(d) > (wide ? 12 : 9)) return null;
            const sign = Math.sign(d) || 0, ad = Math.abs(d);
            const near = Math.min(ad, 1);
            const x = d * (wide ? 44 : 30) + sign * near * (wide ? 110 : 70);
            const ry = (mode === 'detail' ? 0 : -sign * near * 62) + flip * (1 - near * 0.5);
            const tz = (1 - near) * 70 - ad * 8;
            t = `translateX(${x}px) translateZ(${tz}px) rotateY(${ry}deg)`;
            z = 100 - Math.round(ad * 2); w = COVER;
            if (mode === 'detail' && Math.round(d) !== 0) op = 0;
          }
          const isCur = Math.round(d) === 0;
          return (
            <div key={it.id} className={`${s.sleeve} ${isCur ? s.cur : ''}`}
              onPointerUp={e => up(e, i)}
              style={{ transform: t, zIndex: z, opacity: op, width: w, marginLeft: -w / 2, transition: dragging ? 'none' : undefined, ['--art' as any]: `url("${it.art}")` }}>
              <span className={s.spine}><b>{it.title}</b><i>{it.sub.split(' · ')[0]}</i></span>
              <span className={s.cover} />
              {mode === 'detail' && isCur && kind === 'Music' && <span className={s.disc} />}
              {mode === 'detail' && isCur && kind === 'Movies' && (
                <span className={s.reelWrap}>
                  <span className={s.leader} />
                  <span className={s.reel}>
                    {[0, 1, 2, 3, 4, 5].map(k => <i key={k} className={s.hole} style={{ transform: `rotate(${k * 60}deg) translateY(-54px)` }} />)}
                    <b className={s.hub} />
                  </span>
                </span>
              )}
              {mode === 'detail' && isCur && kind === 'Movies' && <span className={s.filmFx}><em>▶ PLAY</em><em>{'00:00:' + String(Math.floor(Date.now() / 1000) % 60).padStart(2, '0')}</em></span>}
            </div>
          );
        })}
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
        <div className={s.info} key={cur.id} onPointerDown={e => e.stopPropagation()}>
          <div className={s.dTitle}>{cur.title}</div>
          <div className={s.dSub}>{cur.sub}</div>
          <div className={s.tags}>{cur.tags.map(t => <span key={t}>{t}</span>)}</div>
          <div className={s.actions}>
            <button id="crate-play" className={s.primary} onClick={() => { buzz(30); onPlay?.(idx); }}>{cur.cta}</button>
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
