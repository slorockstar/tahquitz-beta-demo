'use client';
// Pulse — the Basic handset stripped to its heartbeat. Same liquid navigation and star globe;
// every other room is a field of living dots you can touch. Function comes back later, piece by piece.
import { useCallback, useEffect, useRef, useState } from 'react';
import s from '@/components/basic/basic.module.css';
import p from './pulse.module.css';
import ThumbNav from './ThumbNav';
import Globe from '@/components/basic/StarSphere';
import DotField, { type DotMode } from './DotField';
import Maze from './Maze';
import StreetMap from './StreetMap';
import { geoInterpolate } from 'd3-geo';
const PLANE = (() => { const [lng, lat] = geoInterpolate([8.57, 50.03], [-73.78, 40.64])(0.42); return { lat, lng }; })();

type Screen = 'Journey' | 'Music' | 'Movies' | 'Light' | 'Seat' | 'Play';
const SCREENS: Screen[] = ['Journey', 'Music', 'Movies', 'Light', 'Seat', 'Play'];
const MODE: Record<Exclude<Screen, 'Journey' | 'Play'>, DotMode> = { Music: 'music', Movies: 'movies', Light: 'light', Seat: 'seat' };
const PROGRESS = 0.42, FLIGHT_H = 6 + 2 / 60, HOURS_LEFT = FLIGHT_H * (1 - PROGRESS);
const WORD: Record<Screen, string> = { Journey: '6h 02m', Music: 'tap to play', Movies: 'tap to play · pause', Light: 'drag', Seat: 'drag to recline', Play: 'tilt to roll · shake for new' };
const WAVE = ['#05164D', '#00AFCB', '#0a2a6e'];
const MOMENTS = [{ t: 0.16, label: 'Dinner', icon: '◐', detail: [] }, { t: 0.44, label: 'Movie', icon: '▶', detail: [] }, { t: 0.62, label: 'Rest', icon: '☾', detail: [] }, { t: 0.86, label: 'Breakfast', icon: '◑', detail: [] }];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const buzz = (ms = 10) => { try { navigator.vibrate?.(ms); } catch {} };

export default function HandsetPulse() {
  const [screen, setScreen] = useState<Screen>('Journey');
  const [wave, setWave] = useState<{ x: number; y: number; color: string; key: number } | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [val, setVal] = useState<number | null>(null);
  const [menu, setMenu] = useState(false); // menu open → the room recedes into the background
  const [full, setFull] = useState(false); // phone mode: drop the device frame and fill the real screen
  // on touch phones the whole device must stay flat: iOS Safari mis-targets taps inside a constantly re-tilting 3D transform
  const [touch, setTouch] = useState(false);
  useEffect(() => { setTouch(matchMedia('(pointer: coarse)').matches); }, []);
  const [wins, setWins] = useState(0);
  const [streetMap, setStreetMap] = useState(false); const [mapAt, setMapAt] = useState(PLANE); const [globeKey, setGlobeKey] = useState(0); // pinch the globe all the way in → real map
  // iOS only delivers gyroscope / motion after the user grants it from a tap
  const asked = useRef(false);
  const [motionOk, setMotionOk] = useState(false);
  const askMotion = () => {
    if (asked.current) return;
    const DO = (window as any).DeviceOrientationEvent, DM = (window as any).DeviceMotionEvent;
    if (typeof DO?.requestPermission !== 'function') { asked.current = true; return; }
    // must run synchronously inside a click / touchend for Safari to show the prompt
    DO.requestPermission().then((r: string) => { if (r === 'granted') { asked.current = true; base.current = null; setMotionOk(true); } }).catch(() => {});
    try { DM?.requestPermission?.().catch(() => {}); } catch {}
  };
  const toggleFull = async () => {
    const on = !full; setFull(on); buzz(12);
    try { if (on) await (document.documentElement.requestFullscreen?.({ navigationUI: 'hide' } as any)); else if (document.fullscreenElement) await document.exitFullscreen(); } catch {}
  };
  useEffect(() => { const f = () => { if (!document.fullscreenElement && full && document.fullscreenEnabled) setFull(false); }; document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, [full]);
  const screenRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null); // soft gradient layers that drift after your finger
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const base = useRef<{ x: number; y: number } | null>(null);

  const go = useCallback((to: Screen, cx?: number, cy?: number) => {
    if (to === screen || wave) return;
    const r = screenRef.current?.getBoundingClientRect();
    setWave({ x: r && cx != null ? cx - r.left : (r?.width ?? 380) / 2, y: r && cy != null ? cy - r.top : (r?.height ?? 800) / 2, color: WAVE[SCREENS.indexOf(to) % WAVE.length], key: Date.now() });
    buzz(14);
    setTimeout(() => { setScreen(to); setVal(null); }, 560);
    setTimeout(() => setWave(null), 1100);
  }, [screen, wave]);
  const step = (d: number, x?: number, y?: number) => { const i = SCREENS.indexOf(screen) + d; if (i >= 0 && i < SCREENS.length) go(SCREENS[i], x, y); };

  useEffect(() => {
    const onOri = (e: DeviceOrientationEvent) => { if (e.beta == null) return; setMotionOk(true); const raw = { x: e.beta ?? 0, y: e.gamma ?? 0 }; if (!base.current) base.current = raw; setTilt({ x: clamp(raw.x - base.current.x, -40, 40), y: clamp(raw.y - base.current.y, -60, 60) }); };
    const onMouse = (e: MouseEvent) => setTilt({ x: (e.clientY / window.innerHeight - 0.5) * 30, y: (e.clientX / window.innerWidth - 0.5) * 60 });
    window.addEventListener('deviceorientation', onOri); window.addEventListener('mousemove', onMouse);
    // shake: a hard jolt tells every room to scatter (and the maze to deal a new puzzle)
    let lastShake = 0;
    const onMotion = (e: DeviceMotionEvent) => { const a = e.acceleration ?? e.accelerationIncludingGravity; if (!a) return; const m = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) - (e.acceleration ? 0 : 9.8); const now = Date.now(); if (m > 14 && now - lastShake > 900) { lastShake = now; window.dispatchEvent(new Event('pulse-shake')); } };
    window.addEventListener('devicemotion', onMotion);
    return () => { window.removeEventListener('deviceorientation', onOri); window.removeEventListener('mousemove', onMouse); window.removeEventListener('devicemotion', onMotion); };
  }, []);

  return (
    <main className={`${s.page} ${full ? p.fullPage : ''}`}>
      <h1 className={s.srOnly}>Tahquitz Pulse Handset</h1>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="14" result="b" /><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" /></filter>
      </svg>
      <div className={`${s.device} ${full ? p.fullDevice : ''}`} style={{ transform: full || touch ? 'none' : `perspective(1400px) rotateX(${-tilt.x * 0.2}deg) rotateY(${tilt.y * 0.15}deg)` }}>
        <div ref={screenRef} className={`${s.screen} ${p.ink}`}
          onPointerMoveCapture={e => { const r = screenRef.current!.getBoundingClientRect(); auraRef.current?.style.setProperty('--fx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3)); auraRef.current?.style.setProperty('--fy', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3)); }}
          onClickCapture={askMotion} onTouchEndCapture={askMotion}
          onPointerDown={e => { swipe.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={e => { const d = swipe.current; swipe.current = null; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - d.y)) step(dx < 0 ? 1 : -1, e.clientX, e.clientY); }}>
          <div ref={auraRef} className={p.aura} style={{ ['--tx' as any]: tilt.y / 60, ['--ty' as any]: tilt.x / 40 }} aria-hidden><i /><i /><i /><i /><b className={p.night} /><b className={p.sunGlow} /></div>
          <button id="fullscreen-toggle" className={p.fullBtn} onPointerDown={e => e.stopPropagation()} onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'}>
            <svg viewBox="0 0 24 24">{full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg>
          </button>

          <div className={`${p.depthWrap} ${menu ? p.recede : ''}`}><div className={p.room} key={screen}>
            <div className={p.word}>
              <span>{screen === 'Journey' ? 'New York' : screen}</span>
              <b>{screen === 'Play' && wins ? `${wins} solved · ${Math.max(1, Math.min(6, Math.ceil(HOURS_LEFT)))} rings` : val != null ? `${Math.round(val * 100)}%` : WORD[screen]}</b>
            </div>
            {screen === 'Journey'
              ? <div className={p.field}><Globe sun onSun={(x, y, z) => { const a = auraRef.current; if (!a) return; a.style.setProperty('--sx', x.toFixed(3)); a.style.setProperty('--sy', y.toFixed(3)); a.style.setProperty('--sz', ((z + 1) / 2).toFixed(3)); }} progress={PROGRESS} tilt={tilt} moments={MOMENTS} key={globeKey} onZoom={(z, c) => { if (z >= 3.4) { if (c) setMapAt({ lng: c[0], lat: c[1] }); setStreetMap(true); } }} onPeek={() => {}} /></div>
              : screen === 'Play'
              ? <div className={p.field}><Maze tilt={tilt} hoursLeft={HOURS_LEFT} onWin={setWins} />
                  {touch && !motionOk && <button id="enable-tilt" className={p.tiltBtn} onClick={e => { e.stopPropagation(); asked.current = false; askMotion(); }}>Tap to roll with tilt</button>}</div>
              : <div className={p.field}><DotField mode={MODE[screen]} tilt={tilt} onValue={setVal} /></div>}
          </div></div>

          <ThumbNav items={SCREENS} current={screen} onGo={go} onOpen={setMenu} />

          {streetMap && screen === 'Journey' && <StreetMap center={mapAt} plane={PLANE} onExit={() => { setStreetMap(false); setGlobeKey(k => k + 1); }} />}

          {wave && (
            <div className={s.wave} key={wave.key} style={{ ['--wc' as any]: wave.color }}>
              {[0, 1, 2, 3, 4].map(i => <span key={i} className={s.waveBall} style={{ left: wave.x + (i - 2) * 26, top: wave.y + ((i * 37) % 5 - 2) * 22, animationDelay: `${i * 45}ms` }} />)}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
