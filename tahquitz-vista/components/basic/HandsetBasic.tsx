'use client';
// Basic handset — clean, brand-inspired (navy/blue gradients, Helvetica). Round shapes only.
// Screens change through a liquid "ball" transition that floods from your touch and reverses the colours.
// "5D" motion: tilt X (beta), tilt Y (gamma), twist (alpha), depth (parallax layers), time (heartbeat that quickens as you play).
import { useCallback, useEffect, useRef, useState } from 'react';
import s from './basic.module.css';
import { ALBUMS, FILMS } from '@/components/dashboard/firstLibrary';

type Tilt = { x: number; y: number; z: number };
type Screen = 'Journey' | 'Music' | 'Movies';
const SCREENS: Screen[] = ['Journey', 'Music', 'Movies'];
const LIGHT: Record<Screen, boolean> = { Journey: false, Music: true, Movies: false };
const BG = { dark: '#06195a', light: '#e8f0fb' };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const PROGRESS = 0.62;

const BLOBS = [
  { l: '10%', t: '14%', d: 170, dur: 14, delay: 0 },
  { l: '55%', t: '8%', d: 220, dur: 18, delay: -4 },
  { l: '-5%', t: '52%', d: 240, dur: 16, delay: -8 },
  { l: '60%', t: '62%', d: 180, dur: 20, delay: -2 },
  { l: '30%', t: '38%', d: 130, dur: 12, delay: -6 },
];

export default function HandsetBasic() {
  const [tilt, setTilt] = useState<Tilt>({ x: 0, y: 0, z: 0 });
  const [needsPerm, setNeedsPerm] = useState(false);
  const [screen, setScreen] = useState<Screen>('Journey');
  const [wave, setWave] = useState<{ x: number; y: number; to: Screen; key: number } | null>(null);
  const [idx, setIdx] = useState(0);
  const [energy, setEnergy] = useState(0);
  const base = useRef<Tilt | null>(null);
  const lastFlip = useRef(0);
  const drag = useRef<{ x: number; y: number; moved: number } | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  const light = LIGHT[screen];
  const items = screen === 'Music'
    ? ALBUMS.map(a => ({ id: a.id, art: a.art, title: a.title, sub: `${a.artist} · ${a.genre}` }))
    : FILMS.map(f => ({ id: f.id, art: f.art, title: f.title, sub: `${f.genre} · ${f.mins} min` }));

  const go = useCallback((to: Screen, cx?: number, cy?: number) => {
    if (to === screen || wave) return;
    const r = screenRef.current?.getBoundingClientRect();
    const x = r && cx != null ? cx - r.left : (r?.width ?? 380) / 2;
    const y = r && cy != null ? cy - r.top : (r?.height ?? 800) / 2;
    setWave({ x, y, to, key: Date.now() });
    buzz(14);
    setEnergy(e => Math.min(1, e + 0.25));
    setTimeout(() => { setScreen(to); setIdx(0); }, 560);
    setTimeout(() => setWave(null), 1100);
  }, [screen, wave]);

  const step = useCallback((dir: number, cx?: number, cy?: number) => {
    const n = SCREENS.indexOf(screen) + dir;
    if (n >= 0 && n < SCREENS.length) go(SCREENS[n], cx, cy);
  }, [screen, go]);

  const flip = useCallback((dir: number) => {
    setIdx(i => { const n = clamp(i + dir, 0, items.length - 1); if (n !== i) buzz(); return n; });
    setEnergy(e => Math.min(1, e + 0.12));
  }, [items.length]);

  useEffect(() => {
    const t = setInterval(() => setEnergy(e => Math.max(0, e - 0.03)), 200);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const DOE = (window as any).DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') setNeedsPerm(true);
    const onOri = (e: DeviceOrientationEvent) => {
      const raw = { x: e.beta ?? 0, y: e.gamma ?? 0, z: e.alpha ?? 0 };
      if (!base.current) base.current = raw;
      setTilt({ x: clamp(raw.x - base.current.x, -35, 35), y: clamp(raw.y, -35, 35), z: ((raw.z - base.current.z + 540) % 360) - 180 });
    };
    const onMouse = (e: MouseEvent) => setTilt({ x: (e.clientY / window.innerHeight - 0.5) * 30, y: (e.clientX / window.innerWidth - 0.5) * 30, z: 0 });
    window.addEventListener('deviceorientation', onOri);
    window.addEventListener('mousemove', onMouse);
    return () => { window.removeEventListener('deviceorientation', onOri); window.removeEventListener('mousemove', onMouse); };
  }, []);

  // lean forward/back to thumb through the crate
  useEffect(() => {
    if (screen === 'Journey' || Math.abs(tilt.x) < 18) return;
    const now = Date.now();
    if (now - lastFlip.current < Math.max(160, 520 - (Math.abs(tilt.x) - 18) * 18)) return;
    lastFlip.current = now;
    flip(tilt.x > 0 ? 1 : -1);
  }, [tilt, flip, screen]);

  async function enableMotion() {
    try { await (window as any).DeviceOrientationEvent.requestPermission(); } catch {}
    base.current = null; setNeedsPerm(false); buzz(20);
  }

  const bpm = 1.05 - energy * 0.5;
  const par = (k: number) => `translate3d(${tilt.y * k}px, ${tilt.x * k}px, 0)`;
  const cur = items[idx];
  const waveColor = wave ? (LIGHT[wave.to] ? BG.light : BG.dark) : '';

  return (
    <main className={s.page}>
      <h1 className={s.srOnly}>Tahquitz Basic Handset</h1>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
        </filter>
      </svg>

      <div className={s.device} style={{ transform: `perspective(1400px) rotateX(${-tilt.x * 0.25}deg) rotateY(${tilt.y * 0.35}deg) rotateZ(${tilt.z * 0.02}deg)` }}>
        <div
          ref={screenRef}
          className={`${s.screen} ${light ? s.light : ''}`}
          onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, moved: 0 }; }}
          onPointerUp={e => {
            const d = drag.current; drag.current = null;
            if (!d) return;
            const dx = e.clientX - d.x;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - d.y)) step(dx < 0 ? 1 : -1, e.clientX, e.clientY);
          }}
        >
          {/* idle liquid: blobs drift and merge */}
          <div className={s.liquid} style={{ transform: par(-0.8) }}>
            {BLOBS.map((b, i) => (
              <span key={i} className={s.blob} style={{ left: b.l, top: b.t, width: b.d, height: b.d, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }} />
            ))}
          </div>

          <div className={s.hint}>Tilt · Touch · Swipe</div>

          <div className={s.content} key={screen}>
            {screen === 'Journey' ? (
              <>
                <header className={s.top} style={{ transform: par(0.25) }}>
                  <div className={s.eyebrow}>Frankfurt → New York</div>
                  <h2 className={s.title}>Good evening.<br /><b>3h 12m</b> to go</h2>
                </header>
                <div className={s.heartWrap} style={{ ['--bpm' as any]: `${bpm}s`, transform: par(0.5) }}
                  onPointerDown={() => { setEnergy(e => Math.min(1, e + 0.3)); buzz(30); }}>
                  <span className={s.ripple} /><span className={s.ripple} /><span className={s.ripple} />
                  <span className={s.heart} />
                  <span className={s.bpm}>{Math.round(60 / bpm)} bpm · cabin calm</span>
                </div>
                <div className={s.growth} style={{ transform: par(0.35) }}>
                  {Array.from({ length: 9 }, (_, i) => {
                    const p = i / 8, done = p <= PROGRESS, now = Math.abs(p - PROGRESS) < 0.07, size = 10 + p * 34;
                    return <span key={i} className={`${s.ball} ${done ? s.ballLive : ''} ${now ? s.ballNow : ''}`}
                      style={{ width: size, height: size, opacity: done ? 1 : 0.25, animationDelay: `${i * 0.15}s` }} />;
                  })}
                </div>
                <div className={s.growthLabel}><span>FRA</span><span>{Math.round(PROGRESS * 100)}%</span><span>JFK</span></div>
              </>
            ) : (
              <>
                <header className={s.top} style={{ transform: par(0.25) }}>
                  <div className={s.eyebrow}>{screen === 'Music' ? 'Lean to flip the crate' : 'Tonight’s screening'}</div>
                  <h2 className={s.title}><b>{screen}</b></h2>
                </header>
                <div className={s.crate}
                  onWheel={e => { if (Math.abs(e.deltaY) > 12) flip(e.deltaY > 0 ? 1 : -1); }}
                  onPointerDown={e => { e.stopPropagation(); drag.current = { x: e.clientX, y: e.clientY, moved: 0 }; }}
                  onPointerMove={e => {
                    const d = drag.current; if (!d) return;
                    const dy = e.clientY - d.y;
                    if (Math.abs(dy) > 34) { flip(dy < 0 ? 1 : -1); d.y = e.clientY; d.moved++; }
                  }}
                  onPointerUp={e => {
                    const d = drag.current; drag.current = null; if (!d) return;
                    e.stopPropagation();
                    const dx = e.clientX - d.x;
                    if (d.moved === 0 && Math.abs(dx) > 60) step(dx < 0 ? 1 : -1, e.clientX, e.clientY);
                    else if (d.moved === 0) flip(1);
                  }}>
                  {items.map((it, i) => {
                    const d = i - idx;
                    if (d < -2 || d > 6) return null;
                    let t: string, op = 1, f = 'none';
                    if (d < 0) { t = `translateY(${40 - d * 10}px) translateZ(40px) rotateX(-75deg)`; op = 0; }
                    else if (d === 0) t = `translateZ(40px) rotateX(${clamp(-tilt.x * 0.6, -18, 18)}deg) rotateY(${tilt.y * 0.8}deg)`;
                    else { t = `translateY(${-d * 16}px) translateZ(${-d * 50}px) rotateX(${10 + d * 2}deg) rotateY(${tilt.y * 0.3}deg)`; f = `brightness(${1 - d * 0.12})`; }
                    return <div key={it.id} className={s.sleeve} style={{ backgroundImage: `url(${it.art})`, transform: t, opacity: op, filter: f, zIndex: 100 - Math.abs(d), ['--glare' as any]: d === 0 ? 0.15 + Math.abs(tilt.y) / 60 : 0.1 }} />;
                  })}
                </div>
                <div className={s.caption} key={cur?.id}>
                  <div className={s.capTitle}>{cur?.title}</div>
                  <div className={s.capSub}>{cur?.sub} · {idx + 1}/{items.length}</div>
                </div>
              </>
            )}
          </div>

          {/* screen dots — round, minimal */}
          <nav className={s.dots}>
            {SCREENS.map(n => (
              <button key={n} id={`nav-${n.toLowerCase()}`} aria-label={n}
                className={`${s.dot} ${screen === n ? s.dotOn : ''}`}
                onPointerDown={e => e.stopPropagation()}
                onClick={e => go(n, e.clientX, e.clientY)}><span>{n}</span></button>
            ))}
          </nav>

          {/* liquid transition: merging balls flood from the touch point in the next screen's colour */}
          {wave && (
            <div className={s.wave} key={wave.key} style={{ ['--wc' as any]: waveColor }}>
              {[0, 1, 2, 3, 4].map(i => (
                <span key={i} className={s.waveBall} style={{
                  left: wave.x + (i - 2) * 26, top: wave.y + ((i * 37) % 5 - 2) * 22,
                  animationDelay: `${i * 45}ms`,
                }} />
              ))}
            </div>
          )}

          {needsPerm && <button id="enable-motion" className={s.enable} onPointerDown={e => e.stopPropagation()} onClick={enableMotion}>Tap to feel the motion</button>}
        </div>
      </div>
    </main>
  );
}
