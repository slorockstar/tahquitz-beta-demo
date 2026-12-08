'use client';
// Now Playing — mini pill (on every screen) that expands into a full player.
// Swipe the full player down to fall back to the map. Volume lives on the right edge: slide up/down.
import { useEffect, useRef, useState } from 'react';
import s from './nowplaying.module.css';
import type { CrateItem } from './Crate';

export type NP = { list: CrateItem[]; i: number; kind: 'Music' | 'Movies'; playing: boolean; t: number; open?: boolean };
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const fmt = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60); return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(x).padStart(2, '0')}`; };
export const durOf = (np: NP) => (np.kind === 'Music' ? 200 + (np.list[np.i].title.length * 9) % 90 : 5400 + (np.list[np.i].title.length * 211) % 2400);

/** Pull two vibe colours (dominant + most saturated) from cover art. */
export function vibeFrom(url: string): Promise<[string, string]> {
  return new Promise(res => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d')!;
        x.drawImage(img, 0, 0, 12, 12); const d = x.getImageData(0, 0, 12, 12).data;
        let r = 0, g = 0, b = 0, best = [0, 0, 0], bs = -1;
        for (let i = 0; i < d.length; i += 4) {
          r += d[i]; g += d[i + 1]; b += d[i + 2];
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); const sat = (mx - mn) * (mx / 255);
          if (sat > bs) { bs = sat; best = [d[i], d[i + 1], d[i + 2]]; }
        }
        const n = d.length / 4;
        res([`rgba(${best.join(',')},.55)`, `rgba(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)},.45)`]);
      } catch { res(['rgba(255,150,90,.4)', 'rgba(90,140,255,.3)']); }
    };
    img.onerror = () => res(['rgba(255,150,90,.4)', 'rgba(90,140,255,.3)']);
    img.src = url;
  });
}

export default function NowPlaying({ np, setNp, vol, setVol, onMap }: {
  np: NP | null; setNp: (f: (n: NP | null) => NP | null) => void; vol: number; setVol: (v: number) => void; onMap: () => void;
}) {
  const [full, setFull] = useState(false);
  const [volOn, setVolOn] = useState(false);
  const drag = useRef<{ y: number; v?: number } | null>(null);
  const [dy, setDy] = useState(0);
  const volT = useRef<any>(0);

  useEffect(() => { if (np?.open) { setFull(true); setNp(n => n && { ...n, open: false }); } }, [np?.open]); // eslint-disable-line

  const showVol = () => { setVolOn(true); clearTimeout(volT.current); volT.current = setTimeout(() => setVolOn(false), 1400); };

  const cur = np?.list[np.i];
  const dur = np ? durOf(np) : 1;
  const pct = np ? np.t / dur : 0;
  const toggle = () => { buzz(12); setNp(n => n && { ...n, playing: !n.playing }); };
  const skip = (d: number) => { buzz(10); setNp(n => n && { ...n, i: (n.i + d + n.list.length) % n.list.length, t: 0, playing: true }); };

  return (
    <>
      {/* volume: slide up the right edge */}
      <div className={s.edge}
        onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); drag.current = { y: e.clientY, v: vol }; }}
        onPointerMove={e => { const d = drag.current; if (!d || d.v == null) return; if (!volOn && Math.abs(e.clientY - d.y) < 12) return; const v = Math.max(0, Math.min(1, d.v - (e.clientY - d.y) / 260)); if (Math.round(v * 20) !== Math.round(vol * 20)) buzz(3); setVol(v); showVol(); }}
        onPointerUp={e => { e.stopPropagation(); drag.current = null; }}>
        <span className={`${s.volPill} ${volOn ? s.volOn : ''}`}><span className={s.volFill} style={{ height: `${vol * 100}%` }} /><b>{Math.round(vol * 100)}</b></span>
      </div>

      {np && cur && !full && (
        <button id="mini-player" className={s.mini} onPointerDown={e => e.stopPropagation()} onClick={() => setFull(true)}>
          <span className={s.miniArt}>
            <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" pathLength={1} style={{ strokeDasharray: `${pct} 1` }} /></svg>
            <i style={{ backgroundImage: `url("${cur.art}")`, animationPlayState: np.playing ? 'running' : 'paused' }} />
          </span>
          <span className={s.miniTxt}><b>{cur.title}</b><em>{np.kind === 'Music' ? cur.sub.split(' · ')[0] : `${fmt(np.t)} / ${fmt(dur)}`}</em></span>
          <span className={s.miniBtn} onClick={e => { e.stopPropagation(); toggle(); }}>{np.playing ? '❚❚' : '▶'}</span>
        </button>
      )}

      {np && cur && full && (
        <div className={s.full} style={{ transform: `translateY(${dy}px)`, opacity: 1 - dy / 600 }}
          onPointerDown={e => { e.stopPropagation(); drag.current = { y: e.clientY }; }}
          onPointerMove={e => { if (drag.current && drag.current.v == null) setDy(Math.max(0, e.clientY - drag.current.y)); }}
          onPointerUp={() => { if (dy > 120) { setFull(false); onMap(); buzz(14); } setDy(0); drag.current = null; }}>
          <span className={s.grab} />
          <div className={s.label}>{np.kind === 'Music' ? 'Now playing' : 'Now showing'} · swipe down for the map</div>
          <div className={`${s.bigArt} ${np.kind === 'Movies' ? s.film : ''}`} style={{ backgroundImage: `url("${cur.art}")`, transform: `scale(${np.playing ? 1 : 0.88})` }} />
          <div className={s.title}>{cur.title}</div>
          <div className={s.sub}>{cur.sub}</div>
          <div className={s.scrub} onPointerDown={e => { e.stopPropagation(); const r = (e.currentTarget as Element).getBoundingClientRect(); const v = (e.clientX - r.left) / r.width; setNp(n => n && { ...n, t: Math.round(v * dur) }); buzz(); }}>
            <span style={{ width: `${pct * 100}%` }} /><i style={{ left: `${pct * 100}%` }} />
          </div>
          <div className={s.times}><span>{fmt(np.t)}</span><span>-{fmt(dur - np.t)}</span></div>
          <div className={s.ctrls}>
            <button onClick={() => (np.kind === 'Music' ? skip(-1) : setNp(n => n && { ...n, t: Math.max(0, n.t - 15) }))}>{np.kind === 'Music' ? '⏮' : '↺15'}</button>
            <button className={s.play} onClick={toggle}>{np.playing ? '❚❚' : '▶'}</button>
            <button onClick={() => (np.kind === 'Music' ? skip(1) : setNp(n => n && { ...n, t: Math.min(dur, n.t + 15) }))}>{np.kind === 'Music' ? '⏭' : '15↻'}</button>
          </div>
          <div className={s.foot}>
            <button onClick={() => { setFull(false); onMap(); }}>Map</button>
            <span>Volume {Math.round(vol * 100)} · slide the right edge</span>
            <button onClick={() => { setNp(() => null); setFull(false); }}>Stop</button>
          </div>
        </div>
      )}
    </>
  );
}
