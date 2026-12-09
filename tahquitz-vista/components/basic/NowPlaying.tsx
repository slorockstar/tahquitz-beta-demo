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
  const [closing, setClosing] = useState(false);
  const close = (then?: () => void) => { buzz(14); setClosing(true); setTimeout(() => { setFull(false); setClosing(false); setDy(0); then?.(); }, 520); };
  const seek = (sec: number) => setNp(n => n && { ...n, t: Math.max(0, Math.min(durOf(n) - 1, n.t + sec)) });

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
        <div className={`${s.full} ${closing ? s.closing : ''} ${drag.current ? s.dragging : ''}`}
          style={{ transform: `translateY(${dy}px) scale(${1 - Math.min(dy, 400) / 2400})`, borderRadius: Math.min(dy / 2, 60) }}
          onPointerDown={e => { e.stopPropagation(); drag.current = { y: e.clientY }; }}
          onPointerMove={e => { if (drag.current && drag.current.v == null) { const d = e.clientY - drag.current.y; setDy(d > 0 ? d : d / 6); } }}
          onPointerUp={() => { drag.current = null; if (dy > 120) close(onMap); else setDy(0); }}>
          <span className={`${s.ambientArt} ${np.playing ? '' : s.ambientPaused}`} style={{ backgroundImage: `url("${cur.art}")` }} />
          <span className={s.orbs}>{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ backgroundImage: `url("${cur.art}")`, ['--i' as any]: i }} />)}</span>
          <span className={s.grab} />
          <div className={s.label}>{np.kind === 'Music' ? 'Now playing' : 'Now showing'} · turn to scrub · swipe down for the map</div>
          <Platter key={cur.id} art={cur.art} kind={np.kind} playing={np.playing} onSeek={seek} />
          {(() => { const secs = np.kind === 'Music' ? ['Intro', 'Verse', 'Chorus', 'Verse', 'Chorus', 'Bridge', 'Outro'] : ['Opening', 'Act I', 'Act II', 'Act III', 'Finale']; const sec = secs[Math.min(secs.length - 1, Math.floor(pct * secs.length))];
            return <div className={s.section} key={sec + Math.floor(pct * secs.length)}>{sec}</div>; })()}
          <div className={s.title}>{cur.title}</div>
          <div className={s.sub}>{cur.sub}</div>
          <div className={s.scrub} onPointerDown={e => { e.stopPropagation(); const r = (e.currentTarget as Element).getBoundingClientRect(); const v = (e.clientX - r.left) / r.width; setNp(n => n && { ...n, t: Math.round(v * dur) }); buzz(); }}>
            <span style={{ width: `${pct * 100}%` }} /><i style={{ left: `${pct * 100}%` }} />
            {(np.kind === 'Music' ? [1, 2, 3, 4, 5, 6].map(k => k / 7) : [0.2, 0.4, 0.6, 0.8]).map(m => <b key={m} className={s.mark} style={{ left: `${m * 100}%` }} />)}
          </div>
          <div className={s.times}><span>{fmt(np.t)}</span><span>-{fmt(dur - np.t)}</span></div>
          <div className={`${s.wave} ${np.playing ? s.waveOn : ''}`}>
            {Array.from({ length: 34 }, (_, i) => { const h = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + cur.title.length) * Math.cos(i * 0.45)); const played = i / 34 < pct;
              return <i key={i} className={played ? s.wPlayed : ''} style={{ ['--h' as any]: h, animationDelay: `${(i * 97) % 700}ms`, animationDuration: `${600 + ((i * 131) % 500)}ms` }} />; })}
          </div>
          <div className={s.ctrls}>
            <button onClick={() => (np.kind === 'Music' ? skip(-1) : setNp(n => n && { ...n, t: Math.max(0, n.t - 15) }))}>{np.kind === 'Music' ? '⏮' : '↺15'}</button>
            <button className={s.play} onClick={toggle}>{np.playing ? '❚❚' : '▶'}</button>
            <button onClick={() => (np.kind === 'Music' ? skip(1) : setNp(n => n && { ...n, t: Math.min(dur, n.t + 15) }))}>{np.kind === 'Music' ? '⏭' : '15↻'}</button>
          </div>
          <div className={s.foot}>
            <button onClick={() => close(onMap)}>Map</button>
            <span>Volume {Math.round(vol * 100)} · slide the right edge</span>
            <button onClick={() => close(() => setNp(() => null))}>Stop</button>
          </div>
        </div>
      )}
    </>
  );
}

/** A record (music) or 35mm reel (movies) that spins while playing; turn it with a finger to rewind / fast-forward. */
function Platter({ art, kind, playing, onSeek }: { art: string; kind: 'Music' | 'Movies'; playing: boolean; onSeek: (sec: number) => void }) {
  const [rot, setRot] = useState(0);
  const [shift, setShift] = useState(0); // seconds scrubbed in this gesture
  const [held, setHeld] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  const g = useRef<{ a: number; cx: number; cy: number } | null>(null);
  const vel = useRef(0);
  const seekRef = useRef(onSeek); seekRef.current = onSeek;
  const perTurn = kind === 'Music' ? 20 : 120; // seconds per full turn
  useEffect(() => {
    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!g.current) {
        const base = playing ? (kind === 'Music' ? 160 : 30) : 0; // 33⅓ feel / slow reel
        const coast = vel.current - base;
        if (Math.abs(coast) > 20) seekRef.current((coast * dt) / 360 * perTurn); // flick momentum keeps scrubbing
        vel.current += (base - vel.current) * Math.min(1, dt * 2.2);
        if (Math.abs(vel.current) > 0.5) setRot(r => r + vel.current * dt);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, kind, perTurn]);
  const ang = (e: React.PointerEvent) => Math.atan2(e.clientY - g.current!.cy, e.clientX - g.current!.cx) * 57.3;
  const fmtS = (x: number) => `${x < 0 ? '−' : '+'}${Math.floor(Math.abs(x) / 60)}:${String(Math.floor(Math.abs(x) % 60)).padStart(2, '0')}`;
  return (
    <div ref={el} className={`${s.platter} ${kind === 'Movies' ? s.reelP : s.vinyl} ${playing ? '' : s.paused} ${held ? s.held : ''}`}
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const r = el.current!.getBoundingClientRect(); g.current = { a: 0, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; g.current.a = ang(e); vel.current = 0; setShift(0); setHeld(true); buzz(6); }}
      onPointerMove={e => { const c = g.current; if (!c) return; e.stopPropagation(); const a = ang(e); let d = a - c.a; if (d > 180) d -= 360; if (d < -180) d += 360; c.a = a;
        setRot(r => r + d); vel.current = d * 60; const sec = d / 360 * perTurn; onSeek(sec); setShift(x => x + sec);
        if (Math.floor((rot + d) / 30) !== Math.floor(rot / 30)) buzz(3); }}
      onPointerUp={e => { e.stopPropagation(); g.current = null; setHeld(false); setTimeout(() => setShift(0), 800); }}
      onPointerCancel={() => { g.current = null; setHeld(false); }}>
      {kind === 'Music' ? (
        <div className={s.disc} style={{ transform: `rotate(${rot}deg)` }}><b style={{ backgroundImage: `url("${art}")` }} /></div>
      ) : (
        <div className={s.tapeBody}>
          <span className={s.tapeWin}>
            {[0, 1].map(j => <span key={j} className={s.tapeSpool} style={{ transform: `rotate(${rot}deg)`, ['--wound' as any]: j === 0 ? 0.92 : 0.5 }}>{[0, 1, 2, 3, 4, 5].map(i => <i key={i} style={{ transform: `rotate(${i * 60}deg)` }} />)}</span>)}
          </span>
        </div>
      )}
      {kind === 'Movies' && <span className={`${s.poster} ${playing ? s.posterLit : ''}`} style={{ backgroundImage: `url("${art}")` }} />}
      {kind === 'Music' && <span className={s.toneArm} style={{ transform: `rotate(${playing ? 24 : 4}deg)` }} />}
      {shift !== 0 && <span className={s.shift}>{shift > 0 ? '⏩' : '⏪'} {fmtS(shift)}</span>}
    </div>
  );
}
