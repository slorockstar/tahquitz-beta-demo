'use client';
// Wheel — another way to browse Records / Pictures.
// Sleeves ride a 3D wheel on the right edge (drag / scroll to turn it). Pinch out on the front sleeve and it
// comes apart in layers, like a flat image split into planes: backdrop → sleeve → the record (or tape) sliding out →
// the label text → finally the track list. Pinch back in and the layers fold flat and the wheel returns.
// (Trackpad: ctrl/⌘ + scroll = pinch. Double-tap also opens/closes.)
import { useEffect, useRef, useState } from 'react';
import s from './wheel.module.css';
import type { CrateItem } from './Crate';

const buzz = (p: number | number[] = 6) => { try { navigator.vibrate?.(p as any); } catch {} };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export default function Wheel({ items, kind, nowId, onPlay, tilt = { x: 0, y: 0 } }: { items: CrateItem[]; kind: 'Music' | 'Movies'; nowId?: string; onPlay: (i: number) => void; tilt?: { x: number; y: number } }) {
  const N = items.length; const music = kind === 'Music';
  const [rot, setRot] = useState(0);
  const [open, setOpen] = useState(0);
  const [live, setLive] = useState(false); // finger down → no easing
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ y: number; r: number; d0: number; o0: number; lastTap: number }>({ y: 0, r: 0, d0: 0, o0: 0, lastTap: 0 });
  const wheelT = useRef<any>(0);
  const moved = useRef(false); // a drag shouldn't also count as a tap on a sleeve
  const i = ((Math.round(rot) % N) + N) % N; const it = items[i];
  const step = 360 / Math.max(N, 14);

  const dist = () => { const [a, b] = [...pts.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const settle = () => { setLive(false); setRot(r => Math.round(r)); setOpen(o => (o > 0.45 ? 1 : 0)); };
  useEffect(() => { buzz(4); }, [i]);
  useEffect(() => { if (open === 1) buzz([8, 30, 12]); }, [open === 1]); // eslint-disable-line

  return (
    <div className={s.wheelStage} style={{ ['--o' as any]: open, ['--tx' as any]: `${tilt.x * 0.25}deg`, ['--ty' as any]: `${tilt.y * 0.2}deg`, ['--spin' as any]: `${rot * step}deg` }}
      onPointerDown={e => {
        e.stopPropagation(); // no pointer capture: it would swallow taps on the sleeves
        pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); setLive(true);
        if (pts.current.size === 1) { g.current.y = e.clientY; g.current.r = rot; moved.current = false; }
        if (pts.current.size === 2) { g.current.d0 = dist(); g.current.o0 = open; }
      }}
      onPointerMove={e => {
        if (!pts.current.has(e.pointerId)) return; pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.current.size >= 2) setOpen(clamp(g.current.o0 + (dist() - g.current.d0) / 220, 0, 1));
        if (Math.abs(e.clientY - g.current.y) > 8 || pts.current.size > 1) moved.current = true;
        if (pts.current.size >= 2) {} else if (open < 0.15) setRot(g.current.r - (e.clientY - g.current.y) / 70);
      }}
      onPointerUp={e => {
        const moved = Math.abs(e.clientY - g.current.y) > 8;
        pts.current.delete(e.pointerId);
        if (pts.current.size === 0) {
          const now = Date.now();
          if (!moved && now - g.current.lastTap < 320) { setOpen(o => (o > 0.5 ? 0 : 1)); setLive(false); g.current.lastTap = 0; return; }
          g.current.lastTap = now; settle();
        }
      }}
      onPointerCancel={e => { pts.current.delete(e.pointerId); if (!pts.current.size) settle(); }}
      onWheel={e => {
        e.stopPropagation(); setLive(true); clearTimeout(wheelT.current);
        if (e.ctrlKey || e.metaKey) setOpen(o => clamp(o - e.deltaY / 120, 0, 1));
        else if (open < 0.15) setRot(r => r + e.deltaY / 90);
        wheelT.current = setTimeout(settle, 160);
      }}>

      {/* the queue: sleeves waiting behind in layers, the next one comes forward from the back */}
      <div className={`${s.stack} ${live ? s.live : ''}`}>
        {items.map((x, k) => {
          let d = k - rot; d = ((d % N) + N + N / 2) % N - N / 2; // shortest way round
          if (Math.abs(d) > 3.8) return null;
          const front = Math.abs(d) < 0.5;
          return (
            <button key={x.id} className={`${s.card} ${music ? '' : s.cardTape} ${front ? s.cardFront : ''} ${nowId === x.id ? s.isNow : ''}`}
              style={{
                transform: `translate(${(1 - Math.cos(d * 0.36)) * 260 + Math.abs(d) * 14}px, ${-Math.sin(d * 0.36) * 200}px) scale(${1 - Math.abs(d) * 0.11})`, // an arc bowing left, receding up-right and down-right
                opacity: front && open > 0.02 ? 0 : Math.max(0, 1 - Math.abs(d) / 4.2),
                filter: `blur(${Math.max(0, Math.abs(d) - 1) * 0.8}px)`,
                zIndex: 100 - Math.round(Math.abs(d) * 10),
              }}
              onClick={() => { if (moved.current) return; front ? setOpen(1) : setRot(r => r + d); }}>
              <img src={x.art} alt="" />
              {!front && <span className={s.cardTag}><b>{x.title}</b><em>{x.sub}</em></span>}
            </button>
          );
        })}
      </div>

      {/* the front sleeve, splitting into layers */}
      <div className={`${s.layers} ${live ? s.live : ''}`} key={it.id} style={{ opacity: open > 0.02 ? 1 : 0, pointerEvents: open > 0.02 ? 'auto' : 'none' }}>
        <div className={s.layer} style={{ ['--z' as any]: 0 }}><span className={s.lBack} style={{ backgroundImage: `url("${it.art}")` }} /></div>
        <div className={s.layer} style={{ ['--z' as any]: 1 }}><span className={music ? s.lDisc : s.lTape}>{music ? <i style={{ backgroundImage: `url("${it.art}")` }} /> : <><i /><i /></>}</span></div>
        <div className={s.layer} style={{ ['--z' as any]: 2 }}><img className={music ? s.lCover : s.lPoster} src={it.art} alt={it.title} /></div>
        <div className={s.layer} style={{ ['--z' as any]: 3 }}>
          <span className={s.lTitle}><em>{music ? 'Side A' : 'Feature presentation'}</em><b>{it.title}</b><i>{it.sub}</i></span>
        </div>
        <div className={`${s.layer} ${s.lListLayer}`} style={{ ['--z' as any]: 4 }}>
          <div className={s.lList}>
            <span className={s.label}>{music ? 'track list' : 'cast & story'}</span>
            <ol>{it.notes.slice(1).slice(0, 12).map(t => <li key={t}>{t.replace(/^\d+\.\s*/, '')}</li>)}</ol>
            {!music && <p>{it.notes[0]}</p>}
            <button className={s.ink} onPointerDown={e => e.stopPropagation()} onClick={() => onPlay(i)}>{music ? 'Put it on' : 'Roll the picture'}</button>
          </div>
        </div>
      </div>

      <div className={s.wheelHint}>
        <b>{it.title}</b><span>{it.sub}</span>
        <i className={s.hintSub}>{open > 0.5 ? 'pinch in to close' : 'turn the wheel · pinch out to open'}</i>
        <span className={s.wheelCount}>{String(i + 1).padStart(2, '0')} / {N}</span>
      </div>
    </div>
  );
}
