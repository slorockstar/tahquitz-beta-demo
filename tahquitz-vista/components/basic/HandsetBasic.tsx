'use client';
// Basic handset — clean, brand-inspired (navy/blue gradients, Helvetica). Round shapes only.
// Home is the live flight track under the stars. Screens change through a liquid flood that reverses colours.
// Media: Plastic-style crate (spines → pinch → dig → pull). Turn the phone sideways and the crate fills the screen.
// Background: big orbit arcs re-arrange per screen; content settles in from a blur, one piece after another.
import { useCallback, useEffect, useRef, useState } from 'react';
import s from './basic.module.css';
import { ALBUMS, FILMS, fmtMins, fmtSecs } from '@/components/dashboard/firstLibrary';
import Crate, { type CrateItem } from './Crate';
import Seat from './Seat';

type Tilt = { x: number; y: number };
type Screen = 'Journey' | 'Music' | 'Movies' | 'Light' | 'Seat';
const SCREENS: Screen[] = ['Journey', 'Music', 'Movies', 'Light', 'Seat'];
const LIGHT: Record<Screen, boolean> = { Journey: false, Music: true, Movies: false, Light: true, Seat: false };
const BG = { dark: '#06195a', light: '#e8f0fb' };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };

// flight model
const TOTAL = 520; // minutes FRA → JFK
const PROGRESS = 0.42;
const LEFT = Math.round(TOTAL * (1 - PROGRESS));
const MOMENTS = [
  { t: 0.16, label: 'Dinner', icon: '◐' },
  { t: 0.44, label: 'Movie window', icon: '▶' },
  { t: 0.62, label: 'Rest', icon: '☾' },
  { t: 0.86, label: 'Breakfast', icon: '◑' },
];
const A = { x: 300, y: 196 }, C = { x: 170, y: 30 }, B = { x: 40, y: 196 };
const bez = (t: number) => ({
  x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * C.x + t * t * B.x,
  y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * C.y + t * t * B.y,
});
const ARCS: Record<Screen, [number, number, number][]> = {
  Journey: [[-260, 380, 720], [120, -420, 640], [220, 520, 300]],
  Music: [[-420, -260, 760], [160, 300, 560], [-80, 600, 260]],
  Movies: [[60, -520, 820], [-380, 260, 520], [240, 140, 280]],
  Light: [[-170, -170, 740], [-60, -60, 520], [40, 40, 300]],
  Seat: [[-520, 120, 860], [180, -300, 480], [-60, 560, 340]],
};
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 73) % 340, y: (i * 131) % 230, r: ((i * 7) % 3) * 0.4 + 0.4, d: (i % 7) * 0.6 }));


export default function HandsetBasic() {
  const [tilt, setTilt] = useState<Tilt>({ x: 0, y: 0 });
  const [needsPerm, setNeedsPerm] = useState(false);
  const [screen, setScreen] = useState<Screen>('Journey');
  const [wave, setWave] = useState<{ x: number; y: number; color: string; key: number } | null>(null);
  const [idx, setIdx] = useState(0);
  const [crew, setCrew] = useState(false);
  const [lightLvl, setLightLvl] = useState(0.6);
  const [warmth, setWarmth] = useState<'Warm' | 'Neutral' | 'Cool'>('Warm');
  const [land, setLand] = useState(false);
  const base = useRef<Tilt | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const knob = useRef<{ y: number; v: number } | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  const light = LIGHT[screen];
  const items: CrateItem[] = screen === 'Music'
    ? ALBUMS.map(a => ({ id: a.id, art: a.art, title: a.title, sub: `${a.artist} · ${a.year}`, tags: [String(a.year), a.genre, 'Lossless'],
        facts: [['Artist', a.artist], ['Label', a.label], ['Released', String(a.year)], ['Length', fmtSecs(a.tracks.reduce((t, x) => t + x.secs, 0))]],
        notes: [`${a.tracks.length} tracks from ${a.artist} on ${a.label}. Best enjoyed with noise-cancelling on, somewhere over the Atlantic.`, ...a.tracks.map(t => `${t.n}. ${t.title}   ${fmtSecs(t.secs)}`)], cta: 'Play record' }))
    : FILMS.map(f => ({ id: f.id, art: f.art, title: f.title, sub: `${f.director} · ${f.year}`, tags: [f.rating, f.genre, fmtMins(f.mins)],
        facts: [['Director', f.director], ['Runtime', fmtMins(f.mins)], ['Rating', f.rating], ['Fits flight', f.mins < LEFT - 40 ? `Ends ${fmtMins(LEFT - f.mins)} before landing` : 'Longer than time left']],
        notes: [f.synopsis, ...f.cast], cta: 'Watch now' }));

  const local = (r: DOMRect | undefined, cx?: number, cy?: number) => ({
    x: r && cx != null ? cx - r.left : (r?.width ?? 380) / 2,
    y: r && cy != null ? cy - r.top : (r?.height ?? 800) / 2,
  });

  const go = useCallback((to: Screen, cx?: number, cy?: number) => {
    if (to === screen || wave) return;
    const p = local(screenRef.current?.getBoundingClientRect(), cx, cy);
    setWave({ ...p, color: LIGHT[to] ? BG.light : BG.dark, key: Date.now() });
    buzz(14);
    setTimeout(() => { setScreen(to); setIdx(0); }, 560);
    setTimeout(() => setWave(null), 1100);
  }, [screen, wave]);

  const step = (dir: number, cx?: number, cy?: number) => {
    const n = SCREENS.indexOf(screen) + dir;
    if (n >= 0 && n < SCREENS.length) go(SCREENS[n], cx, cy);
  };
  const move = (dir: number) => setIdx(i => { const n = clamp(i + dir, 0, items.length - 1); if (n !== i) buzz(); return n; });

  function callCrew(e: React.MouseEvent) {
    e.stopPropagation();
    const next = !crew;
    setCrew(next);
    buzz(next ? [20, 60, 20] as any : 10);
    if (next && !wave) {
      const p = local(screenRef.current?.getBoundingClientRect(), e.clientX, e.clientY);
      setWave({ ...p, color: 'rgba(255,173,0,.9)', key: Date.now() });
      setTimeout(() => setWave(null), 1100);
    }
  }
  useEffect(() => { if (!crew) return; const t = setTimeout(() => setCrew(false), 12000); return () => clearTimeout(t); }, [crew]);

  useEffect(() => {
    const DOE = (window as any).DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') setNeedsPerm(true);
    const onOri = (e: DeviceOrientationEvent) => {
      const ang = (window.screen as any).orientation?.angle ?? (window as any).orientation ?? 0;
      const b = e.beta ?? 0, gm = e.gamma ?? 0;
      const raw = ang === 90 ? { x: -gm, y: b } : ang === -90 || ang === 270 ? { x: gm, y: -b } : { x: b, y: gm };
      if (!base.current) base.current = raw;
      setTilt({ x: clamp(raw.x - base.current.x, -40, 40), y: clamp(raw.y - base.current.y, -60, 60) });
    };
    const onMouse = (e: MouseEvent) => setTilt({ x: (e.clientY / window.innerHeight - 0.5) * 30, y: (e.clientX / window.innerWidth - 0.5) * 60 });
    const mq = window.matchMedia('(orientation: landscape) and (pointer: coarse) and (max-height: 600px)');
    const onMq = () => { setLand(mq.matches); base.current = null; };
    onMq();
    mq.addEventListener('change', onMq);
    window.addEventListener('deviceorientation', onOri);
    window.addEventListener('mousemove', onMouse);
    return () => { mq.removeEventListener('change', onMq); window.removeEventListener('deviceorientation', onOri); window.removeEventListener('mousemove', onMouse); };
  }, []);

  function dial(e: React.PointerEvent) {
    const r = (e.currentTarget as Element).getBoundingClientRect();
    let a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; // -180..180, 0 = right
    a = (a - 135 + 720) % 360; // 0 at start of arc
    if (a > 270) a = a > 315 ? 0 : 270;
    const v = Math.round((a / 270) * 20) / 20;
    if (v !== lightLvl) buzz(3);
    setLightLvl(v);
  }

  async function enableMotion() {
    try { await (window as any).DeviceOrientationEvent.requestPermission(); } catch {}
    base.current = null; setNeedsPerm(false); buzz(20);
  }

  const par = (k: number) => `translate3d(${tilt.y * k * 0.5}px, ${tilt.x * k}px, 0)`;
  const cur = items[idx];
  const plane = bez(PROGRESS);
  const arcPath = `M${A.x},${A.y} Q${C.x},${C.y} ${B.x},${B.y}`;
  const nextMoment = MOMENTS.find(m => m.t > PROGRESS);
  const film = FILMS.find(f => f.mins < LEFT - 60) ?? FILMS[0];

  return (
    <main className={s.page}>
      <h1 className={s.srOnly}>Tahquitz Basic Handset</h1>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
        </filter>
      </svg>

      <div className={`${s.device} ${land && (screen === 'Music' || screen === 'Movies') ? s.land : ''}`} style={{ transform: land ? undefined : `perspective(1400px) rotateX(${-tilt.x * 0.2}deg) rotateY(${tilt.y * 0.15}deg)` }}>
        <div
          ref={screenRef}
          className={`${s.screen} ${light ? s.light : ''}`}
          onPointerDown={e => { swipe.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={e => {
            const d = swipe.current; swipe.current = null; if (!d) return;
            const dx = e.clientX - d.x;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - d.y)) step(dx < 0 ? 1 : -1, e.clientX, e.clientY);
          }}
        >
          <div className={s.liquid} style={{ transform: par(-0.8) }}>
            {[0, 1, 2, 3, 4].map(i => <span key={i} className={s.blob} style={{ left: `${(i * 23) % 70}%`, top: `${(i * 37) % 80}%`, width: 140 + i * 25, height: 140 + i * 25, animationDuration: `${12 + i * 2}s`, animationDelay: `${-i * 3}s` }} />)}
          </div>

          {/* orbit arcs: three big circles that glide to a new arrangement on every screen */}
          <div className={s.arcs} aria-hidden>
            {ARCS[screen].map((a, i) => <span key={i} className={s.arc} style={{ width: a[2], height: a[2], transform: `translate(${a[0] + tilt.y * (i + 1) * 0.3}px, ${a[1] + tilt.x * (i + 1) * 0.3}px)`, transitionDelay: `${i * 90}ms` }} />)}
          </div>

          {/* crew call shortcut — always one tap away */}
          <button id="crew-call" className={`${s.crew} ${crew ? s.crewOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={callCrew} aria-pressed={crew}>
            <span className={s.crewDot} />{crew ? 'Crew coming' : 'Crew'}
          </button>

          <div className={s.content} key={screen}>
            {screen === 'Journey' && (
              <>
                <header className={s.top}>
                  <div className={s.eyebrow}>Frankfurt → New York · LH 400</div>
                  <h2 className={s.title}><b>{fmtMins(LEFT)}</b><br />to New York</h2>
                </header>
                <div className={s.map} style={{ transform: par(0.3) }}>
                  <svg viewBox="0 0 340 240" className={s.mapSvg}>
                    <defs>
                      <linearGradient id="trail" x1="1" x2="0"><stop offset="0" stopColor="#8fc0ff" stopOpacity=".2" /><stop offset="1" stopColor="#ffffff" /></linearGradient>
                    </defs>
                    <g style={{ transform: par(-0.6) }}>
                      {STARS.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={st.r} className={s.star} style={{ animationDelay: `${st.d}s` }} />)}
                    </g>
                    <path d={arcPath} className={s.arcFuture} />
                    <path d={arcPath} className={s.arcPast} pathLength={1} style={{ strokeDasharray: `${PROGRESS} 1` }} stroke="url(#trail)" />
                    {MOMENTS.map(m => { const p = bez(m.t); const past = m.t < PROGRESS; return (
                      <g key={m.label} opacity={past ? 0.35 : 1}>
                        <circle cx={p.x} cy={p.y} r={4} className={s.moment} />
                        <text x={p.x} y={p.y - 12} className={s.momentLbl}>{m.label}</text>
                      </g>); })}
                    {[{ ...A, c: 'FRA' }, { ...B, c: 'JFK' }].map(a => (
                      <g key={a.c}><circle cx={a.x} cy={a.y} r={5} className={s.port} /><text x={a.x} y={a.y + 22} className={s.portLbl}>{a.c}</text></g>
                    ))}
                    <circle cx={plane.x} cy={plane.y} r={14} className={s.planeHalo} />
                    <circle cx={plane.x} cy={plane.y} r={6} className={s.plane} />
                  </svg>
                </div>
                <div className={s.stats}>
                  <div><b>{Math.round(PROGRESS * 100)}%</b><span>flown</span></div>
                  <div><b>11,280 m</b><span>altitude</span></div>
                  <div><b>14:05</b><span>lands, local</span></div>
                </div>
                <div className={s.cards}>
                  {nextMoment && <div className={s.card}><span className={s.cardIcon}>{nextMoment.icon}</span><div><b>{nextMoment.label}</b> in {fmtMins(Math.round((nextMoment.t - PROGRESS) * TOTAL))}</div></div>}
                  <button id="suggest-film" className={`${s.card} ${s.cardCta}`} onPointerDown={e => e.stopPropagation()} onClick={e => go('Movies', e.clientX, e.clientY)}>
                    <span className={s.cardIcon}>▶</span>
                    <div>Start <b>{film.title}</b> now — ends {fmtMins(LEFT - film.mins)} before landing</div>
                  </button>
                </div>
              </>
            )}

            {(screen === 'Music' || screen === 'Movies') && (
              <>
                <header className={s.top}>
                  <div className={s.eyebrow}>{screen === 'Music' ? 'Your crate · ' + items.length + ' records' : 'Tonight’s shelf · ' + items.length + ' titles'}</div>
                  <h2 className={s.title}><b>{screen}</b></h2>
                </header>
                <Crate items={items} tilt={tilt} kind={screen} wide={land} />
              </>
            )}

            {screen === 'Light' && (
              <>
                <header className={s.top}>
                  <div className={s.eyebrow}>Reading light · turn the orbit</div>
                  <h2 className={s.title}><b>{Math.round(lightLvl * 100)}%</b><br />{warmth.toLowerCase()} light</h2>
                </header>
                <div className={s.lampWrap}
                  onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); knob.current = { y: 1, v: lightLvl }; dial(e); }}
                  onPointerMove={e => { if (knob.current) dial(e); }}
                  onPointerUp={e => { e.stopPropagation(); knob.current = null; buzz(); }}>
                  <span className={`${s.lamp} ${s['lamp' + warmth]}`} style={{ ['--lvl' as any]: lightLvl }} />
                  <svg viewBox="0 0 260 260" className={s.orbit}>
                    {[0, 1, 2, 3, 4].map(i => <circle key={i} cx="130" cy="130" r={66 + i * 10} className={s.orbitRing} style={{ opacity: lightLvl > i / 5 ? 0.55 - i * 0.08 : 0.06, transitionDelay: `${i * 40}ms` }} />)}
                    <circle cx="130" cy="130" r="118" className={s.track} pathLength={1} style={{ strokeDasharray: '0.75 1' }} />
                    <circle cx="130" cy="130" r="118" className={s.trackOn} pathLength={1} style={{ strokeDasharray: `${0.75 * lightLvl} 1` }} />
                    {(() => { const a = (135 + 270 * lightLvl) * Math.PI / 180; return <circle cx={130 + 118 * Math.cos(a)} cy={130 + 118 * Math.sin(a)} r="11" className={s.knob} />; })()}
                  </svg>
                </div>
                <div className={s.chips}>
                  {(['Warm', 'Neutral', 'Cool'] as const).map(w => (
                    <button key={w} id={`light-${w.toLowerCase()}`} className={`${s.chip} ${warmth === w ? s.chipOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setWarmth(w); buzz(); }}>{w}</button>
                  ))}
                </div>
                <div className={s.chips}>
                  {([['Read', 0.85], ['Dine', 0.55], ['Relax', 0.3], ['Off', 0]] as const).map(([n, v]) => (
                    <button key={n} id={`scene-${n.toLowerCase()}`} className={s.chip} onPointerDown={e => e.stopPropagation()} onClick={() => { setLightLvl(v); buzz(); }}>{n}</button>
                  ))}
                </div>
              </>
            )}

            {screen === 'Seat' && <Seat tilt={tilt} />}
          </div>

          <nav className={s.dots}>
            {SCREENS.map(n => (
              <button key={n} id={`nav-${n.toLowerCase()}`} aria-label={n} className={`${s.dot} ${screen === n ? s.dotOn : ''}`}
                onPointerDown={e => e.stopPropagation()} onClick={e => go(n, e.clientX, e.clientY)}>
                <span className={s.dotLbl}>{n}</span>
              </button>
            ))}
          </nav>

          {wave && (
            <span className={s.bloom} key={'b' + wave.key} style={{ left: wave.x, top: wave.y, ['--wc' as any]: wave.color }} />
          )}
          {wave && (
            <div className={s.wave} key={wave.key} style={{ ['--wc' as any]: wave.color }}>
              {[0, 1, 2, 3, 4].map(i => <span key={i} className={s.waveBall} style={{ left: wave.x + (i - 2) * 26, top: wave.y + ((i * 37) % 5 - 2) * 22, animationDelay: `${i * 45}ms` }} />)}
            </div>
          )}

          {needsPerm && <button id="enable-motion" className={s.enable} onPointerDown={e => e.stopPropagation()} onClick={enableMotion}>Tap to feel the motion</button>}
        </div>
      </div>
    </main>
  );
}
