'use client';
// Basic handset — clean, brand-inspired (navy/blue gradients, Helvetica). Round shapes only.
// Home is the live flight track under the stars. Screens change through a liquid flood that reverses colours.
// Media: Plastic-style crate (spines → pinch → dig → pull). Turn the phone sideways and the crate fills the screen.
// Background: one quiet breathing mood glow per screen; content settles in from a blur, one piece after another.
import { useCallback, useEffect, useRef, useState } from 'react';
import s from './basic.module.css';
import { fmtMins, fmtSecs } from '@/components/dashboard/firstLibrary';
import { B_ALBUMS as ALBUMS, B_FILMS as FILMS } from './basicLibrary';
import Crate, { type CrateItem } from './Crate';
import Wheel from './Wheel';
import w from './wheel.module.css';
import Seat from './Seat';
import Orbit from './Orbit';
import Globe from './StarSphere';
import NowPlaying, { type NP, vibeFrom, durOf } from './NowPlaying';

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
  { t: 0.16, label: 'Dinner', icon: '◐', detail: ['Seared sea bass, saffron risotto', 'Braised short rib, root vegetables', 'Wild mushroom tart (V)'] },
  { t: 0.44, label: 'Movie window', icon: '▶', detail: ['Three hours of smooth air ahead', 'The perfect moment for a feature film'] },
  { t: 0.62, label: 'Rest', icon: '☾', detail: ['Cabin lights dim, shades lower', 'Crew stay quiet unless you call'] },
  { t: 0.86, label: 'Breakfast', icon: '◑', detail: ['Warm croissant & berries', 'Eggs Florentine', 'Fresh coffee or tea'] },
];
const A = { x: 300, y: 196 }, C = { x: 170, y: 30 }, B = { x: 40, y: 196 };
const bez = (t: number) => ({
  x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * C.x + t * t * B.x,
  y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * C.y + t * t * B.y,
});
const MOOD: Record<Screen, [string, string]> = {
  Journey: ['rgba(255,150,90,.38)', 'rgba(90,140,255,.25)'],  // sun setting behind you
  Music: ['rgba(120,170,255,.35)', 'rgba(255,190,140,.25)'],
  Movies: ['rgba(70,110,255,.4)', 'rgba(20,30,90,.0)'],
  Light: ['rgba(255,210,150,.2)', 'rgba(255,180,90,.4)'],
  Seat: ['rgba(110,140,255,.3)', 'rgba(40,60,160,.0)'],
};
const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const KM = 6200;
const BELOW: [number, string][] = [[0, 'Germany'], [0.08, 'Belgium'], [0.13, 'the English Channel'], [0.19, 'Ireland'], [0.28, 'the North Atlantic'], [0.5, 'the sea south of Greenland'], [0.64, 'the Labrador Sea'], [0.77, 'Newfoundland'], [0.87, 'Nova Scotia'], [0.95, 'Long Island']];
const belowAt = (p: number) => [...BELOW].reverse().find(b => p >= b[0])![1];
const localAt = (p: number) => { const lon = 8.57 + (-73.78 - 8.57) * p; const d = new Date(Date.now() + (lon / 15) * 3600e3); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
// Ambient styles (like a car's ambient themes): a wallpaper gradient + two mood colours. "Now playing" follows the media.
const STYLES: { n: string; bg: string; m: [string, string] }[] = [
  { n: 'Now playing', bg: 'conic-gradient(from 200deg, #ff9a5a, #6a5cff, #2fd1c5, #ff9a5a)', m: ['', ''] },
  { n: 'Polar night', bg: 'linear-gradient(180deg, #0b1d5a, #3b4fd8 60%, #7fa6ff)', m: ['rgba(90,120,255,.45)', 'rgba(20,40,140,.4)'] },
  { n: 'High surf', bg: 'linear-gradient(160deg, #04324a, #0f8fb3 55%, #bff3ff)', m: ['rgba(40,190,230,.45)', 'rgba(10,80,120,.35)'] },
  { n: 'Mystical coast', bg: 'linear-gradient(180deg, #3a2a6b, #c86b9a 50%, #ffb27a)', m: ['rgba(255,150,120,.45)', 'rgba(150,90,200,.35)'] },
  { n: 'Colourful clouds', bg: 'radial-gradient(circle at 30% 60%, #ff3d9a, transparent 50%), radial-gradient(circle at 70% 40%, #4f6bff, transparent 50%), #1a0f3d', m: ['rgba(255,70,160,.45)', 'rgba(80,110,255,.4)'] },
  { n: 'Northern lights', bg: 'linear-gradient(180deg, #021a24, #0b6b55 50%, #3dffb0)', m: ['rgba(60,255,170,.4)', 'rgba(10,90,80,.35)'] },
];
const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 73) % 340, y: (i * 131) % 230, r: ((i * 7) % 3) * 0.4 + 0.4, d: (i % 7) * 0.6 }));


export default function HandsetBasic() {
  const [progress, setProgress] = useState(0.42);
  const PROGRESS = progress;
  const LEFT = Math.round(TOTAL * (1 - progress));
  const [peek, setPeek] = useState<{ i: number; x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pull, setPull] = useState(0);
  const pullRef = useRef<{ y: number } | null>(null);
  const [calm, setCalm] = useState(false);
  const [seatPreset, setSeatPreset] = useState<string | undefined>(undefined);
  const [wake, setWake] = useState<null | 'rise' | 'chosen'>(null);
  const [breakfast, setBreakfast] = useState('');
  const [arrived, setArrived] = useState(false);
  const [demo, setDemo] = useState(false);
  const [np, setNp] = useState<NP | null>(null);
  const [vol, setVol] = useState(0.6);
  const [hint, setHint] = useState<{ k: number; m: string } | null>(null);
  const say = (m: string) => { setHint({ k: Date.now(), m }); setTimeout(() => setHint(h => (h && Date.now() - h.k > 1700 ? null : h)), 1800); };
  const [vibe, setVibe] = useState<[string, string] | null>(null);
  const [ambient, setAmbient] = useState('Now playing');
  const [compact, setCompact] = useState(false);
  const [shelf, setShelf] = useState<'crate' | 'wheel'>('crate'); // alternate browse mode, remembered per device
  useEffect(() => { if (localStorage.getItem('basicShelf') === 'wheel') setShelf('wheel'); }, []);
  const pickShelf = (m: 'crate' | 'wheel') => { setShelf(m); localStorage.setItem('basicShelf', m); buzz(); };
  const [scrollY, setScrollY] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState<Tilt>({ x: 0, y: 0 });
  const [needsPerm, setNeedsPerm] = useState(false);
  const [screen, setScreen] = useState<Screen>('Journey');
  const [wave, setWave] = useState<{ x: number; y: number; color: string; key: number } | null>(null);
  const [idx, setIdx] = useState(0);
  const [crew, setCrew] = useState(false);
  const [lightLvl, setLightLvl] = useState(0.6);
  const [warmth, setWarmth] = useState<'Warm' | 'Neutral' | 'Cool'>('Warm');
  const [land, setLand] = useState(false);
  const [bumpy, setBumpy] = useState(false);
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
    setTimeout(() => { setScreen(to); setIdx(0); setCompact(false); setScrollY(0); }, 560);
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
  useEffect(() => { const a = setTimeout(() => { setBumpy(true); buzz([10, 40, 10] as any); }, 25000); const b = setTimeout(() => setBumpy(false), 45000); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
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

  useEffect(() => {
    if (!np?.playing) return;
    const t = setInterval(() => setNp(n => { if (!n) return n; const d = durOf(n); return n.t + 1 >= d ? { ...n, i: (n.i + 1) % n.list.length, t: 0 } : { ...n, t: n.t + 1 }; }), 1000);
    return () => clearInterval(t);
  }, [np?.playing]);
  const npArt = np?.list[np.i]?.art;
  useEffect(() => { if (npArt) vibeFrom(npArt).then(setVibe); else setVibe(null); }, [npArt]);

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
          onPointerDown={e => {
            swipe.current = { x: e.clientX, y: e.clientY };
            const r = screenRef.current!.getBoundingClientRect();
            if (e.clientY - r.top < 150 && !calm && (contentRef.current?.scrollTop ?? 0) <= 0) { pullRef.current = { y: e.clientY }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }
          }}
          onPointerMove={e => { if (pullRef.current) { const v = Math.max(0, e.clientY - pullRef.current.y); setPull(v); if (v > 140 && pull <= 140) buzz(20); } }}
          onPointerUp={e => {
            if (pullRef.current) { pullRef.current = null; if (pull > 140) { setCalm(true); setLightLvl(0); setSeatPreset('Bed'); buzz([20, 80, 30] as any); } setPull(0); }
            const d = swipe.current; swipe.current = null; if (!d) return;
            const dx = e.clientX - d.x;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - d.y)) step(dx < 0 ? 1 : -1, e.clientX, e.clientY);
          }}
        >
          {/* one quiet, breathing glow — the mood of the screen (sunset horizon on Journey, lamp colour on Light) */}
          {(() => {
            const st = STYLES.find(x => x.n === ambient)!;
            const follow = ambient === 'Now playing' && np && vibe;
            const m1 = follow ? vibe![0] : ambient !== 'Now playing' ? st.m[0] : MOOD[screen][0];
            const m2 = screen === 'Light' && !follow && ambient === 'Now playing' ? `rgba(${warmth === 'Cool' ? '160,205,255' : warmth === 'Neutral' ? '255,236,200' : '255,180,90'},${0.15 + lightLvl * 0.45})` : follow ? vibe![1] : ambient !== 'Now playing' ? st.m[1] : MOOD[screen][1];
            return (<>
              {follow && <div className={s.wall} key={npArt} style={{ backgroundImage: `url("${npArt}")`, opacity: np!.playing ? 0.38 : 0.2 }} />}
              {ambient !== 'Now playing' && <div className={s.wall} key={ambient} style={{ background: st.bg, opacity: 0.32 }} />}
              <div className={`${s.mood} ${follow && np!.playing ? s.moodPulse : ''}`} style={{ ['--m1' as any]: m1, ['--m2' as any]: m2, transform: par(-0.4) }} />
            </>);
          })()}

          {/* crew call shortcut — always one tap away */}
          <button id="crew-call" className={`${s.crew} ${crew ? s.crewOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={callCrew} aria-pressed={crew}>
            <span className={s.crewDot} />{crew ? 'Anna is coming' : 'Crew'}
          </button>

          <div className={`${s.content} ${screen === 'Music' || screen === 'Movies' ? s.contentFixed : ''}`} key={screen} ref={contentRef} onScroll={e => { const y = (e.currentTarget as HTMLDivElement).scrollTop; setScrollY(y); if (screen === 'Journey' || screen === 'Light' || screen === 'Seat') setCompact(y > 40); else if (y > 20) setCompact(true); }}>
            {screen === 'Journey' && (
              <>
                <header className={`${s.top} ${s.sticky} ${compact ? s.topCompact : ''}`}>
                  <div className={s.eyebrow}>{greet()}, Michael</div>
                  <h2 className={s.title}><b>{fmtMins(LEFT)}</b><br />until New York</h2>
                  <p className={s.whisper}>Touch the stars. Pinch to dive in, hold a gold moment to peek.</p>
                </header>
                <div className={s.globe}>
                  <Globe progress={progress} tilt={tilt} moments={MOMENTS} onZoom={setZoom}
                    onPeek={(i, x, y) => { if (i == null) return setPeek(null); const r = screenRef.current!.getBoundingClientRect(); setPeek({ i, x: (x ?? 0) - r.left, y: (y ?? 0) - r.top }); }} />
                  <div className={`${s.below} ${zoom > 2.2 ? s.belowOn : ''}`}>Below you · <b>{belowAt(progress)}</b> · {localAt(progress)} local</div>
                </div>
                <div className={s.stats}>
                  <div><b>{Math.round(PROGRESS * 100)}%</b><span>flown</span></div>
                  <div><b>11,280 m</b><span>altitude</span></div>
                  <div><b>14:05</b><span>lands, local</span></div>
                </div>
                <div className={s.cards}>
                  {bumpy && <div className={`${s.card} ${s.calm}`}><span className={`${s.cardIcon} ${s.breath}`} /><div><b>A little bumpy for ~10 min.</b> Totally normal at this altitude — seatbelt on, breathe with the circle.</div></div>}
                  {!bumpy && <div className={s.card}><span className={s.cardIcon}>✦</span><div>You’ve flown <b>{Math.round(KM * PROGRESS).toLocaleString()} km</b> so far — already farther than Frankfurt to Reykjavík.</div></div>}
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
                <header className={`${s.top} ${s.sticky} ${compact ? s.topCompact : ''}`}>
                  <div className={s.eyebrow}>{screen === 'Music' ? 'Your crate · ' + items.length + ' records' : 'Tonight’s shelf · ' + items.length + ' titles'}</div>
                  <h2 className={s.title}><b>{screen}</b></h2>
                  <div className={w.modeSwitch} onPointerDown={e => e.stopPropagation()}>
                    <span className={w.modePill} style={{ transform: `translateX(${shelf === 'wheel' ? '100%' : '0'})` }} />
                    <button id="shelf-crate" aria-pressed={shelf === 'crate'} onClick={() => pickShelf('crate')}>Crate</button>
                    <button id="shelf-wheel" aria-pressed={shelf === 'wheel'} onClick={() => pickShelf('wheel')}>Wheel</button>
                  </div>
                </header>
                {shelf === 'wheel' ? <Wheel items={items} tilt={tilt} kind={screen as 'Music' | 'Movies'} nowId={np?.list[np.i]?.id}
                  onPlay={i => setNp({ list: items, i, kind: screen as 'Music' | 'Movies', playing: true, t: 0, open: true })} /> : <Crate items={items} tilt={tilt} kind={screen} wide={land} onCompact={setCompact} nowId={np?.list[np.i]?.id} playing={!!np?.playing}
                  onToggle={(i, p) => setNp(n => (n && n.list[n.i]?.id === items[i].id ? { ...n, playing: p } : p ? { list: items, i, kind: screen as 'Music' | 'Movies', playing: true, t: 0 } : n))}
                  onSeek={sec => setNp(n => n && { ...n, t: Math.max(0, n.t + sec) })} onPlay={i => setNp({ list: items, i, kind: screen as 'Music' | 'Movies', playing: true, t: 0, open: true })} />}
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
                <div className={s.styles}>
                  <div className={s.stylesHead}>Ambient style</div>
                  <div className={s.stylesRow} onPointerDown={e => e.stopPropagation()}>
                    {STYLES.map(st => (
                      <button key={st.n} id={`style-${st.n.toLowerCase().replace(/ /g, '-')}`} className={`${s.styleCard} ${ambient === st.n ? s.styleOn : ''}`}
                        style={{ background: st.n === 'Now playing' && npArt ? `center / cover url("${npArt}")` : st.bg }} onClick={() => { setAmbient(st.n); buzz(); }}>
                        <span>{st.n}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {screen === 'Seat' && <Seat tilt={tilt} preset={seatPreset} />}
          </div>

          {!(land && (screen === 'Music' || screen === 'Movies')) && <Orbit items={SCREENS} current={screen} onGo={go} tilt={tilt} onShortcut={id => {
            const vMute = () => { setVol(v => (v > 0 ? 0 : 0.6)); say(vol > 0 ? 'Muted' : 'Sound on'); };
            switch (id) {
              case 'crew': document.getElementById('crew-call')?.click(); break;
              case 'calm': setCalm(true); setLightLvl(0); setSeatPreset('Bed'); break;
              case 'dnd': say('Do not disturb · crew will let you rest'); break;
              case 'arrival': setArrived(true); break;
              case 'mute': vMute(); break;
              case 'vol+': setVol(v => Math.min(1, v + 0.15)); say('Louder'); break;
              case 'pause': setNp(n => n && { ...n, playing: !n.playing }); say(np ? (np.playing ? 'Paused' : 'Playing') : 'Nothing playing yet'); break;
              case 'skip': setNp(n => n && { ...n, i: (n.i + 1) % n.list.length, t: 0, playing: true }); say(np ? 'Skipped' : 'Nothing playing yet'); break;
              case 'skip15': setNp(n => n && { ...n, t: n.t + 15 }); say('+15 seconds'); break;
              case 'player': setNp(n => n && { ...n, open: true }); if (!np) say('Nothing playing yet'); break;
              case 'subs': say('Subtitles · English'); break;
              case 'tv': say('Live TV · coming up'); break;
              case 'games': say('Games · coming up'); break;
              case 'read': setLightLvl(0.85); say('Reading light on'); break;
              case 'dim': setLightLvl(0.2); say('Dimmed'); break;
              case 'lightoff': setLightLvl(0); say('Lights off'); break;
              case 'ambient': go('Light'); break;
              case 'massage': say('Massage · gentle wave'); break;
              default: setSeatPreset(id); say(`Seat · ${id}`);
            }
          }} />}
          {hint && <div key={hint.k} className={s.shortcutHint}>{hint.m}</div>}

          {wave && (
            <div className={s.wave} key={wave.key} style={{ ['--wc' as any]: wave.color }}>
              {[0, 1, 2, 3, 4].map(i => <span key={i} className={s.waveBall} style={{ left: wave.x + (i - 2) * 26, top: wave.y + ((i * 37) % 5 - 2) * 22, animationDelay: `${i * 45}ms` }} />)}
            </div>
          )}

          {crew && (
            <div className={s.toast} onPointerDown={e => e.stopPropagation()}>
              <svg viewBox="0 0 36 36" className={s.toastRing}><circle cx="18" cy="18" r="15" pathLength={1} /></svg>
              <div><b>Anna is on her way</b><span>About 2 minutes · seat 2A</span></div>
              <button id="crew-cancel" onClick={() => { setCrew(false); buzz(); }}>No longer needed</button>
            </div>
          )}

          {/* pull-to-calm: a liquid drop stretches from the top */}
          {pull > 0 && (
            <div className={s.pull} style={{ ['--p' as any]: Math.min(1, pull / 140) }}>
              <span className={s.pullDrop} style={{ height: 40 + Math.min(pull, 200) * 0.8 }} />
              <span className={s.pullLbl}>{pull > 140 ? 'Release to rest' : 'Pull to rest'}</span>
            </div>
          )}

          {peek && (() => { const m = MOMENTS[peek.i]; const W = 260; const x = Math.max(16, Math.min(peek.x - W / 2, 380 - W - 16)); return (
            <div className={s.peek} style={{ left: x, top: Math.max(70, peek.y - 190), width: W }}>
              <div className={s.peekHead}><span className={s.cardIcon}>{m.icon}</span><div><b>{m.label}</b><span>in {fmtMins(Math.max(0, Math.round((m.t - PROGRESS) * TOTAL)))} · {belowAt(m.t)}</span></div></div>
              {m.detail.map(d => <p key={d}>{d}</p>)}
            </div>); })()}

          {calm && (
            <div className={s.calmOverlay} onPointerDown={e => e.stopPropagation()} onClick={() => { setCalm(false); setLightLvl(0.4); buzz(); }}>
              <span className={s.calmOrb} />
              <h3>Rest well, Michael.</h3>
              <p>Lights off · shades down · seat going flat<br />Crew won’t disturb you. We’ll wake you 40 min before landing.</p>
              <span className={s.calmHint}>Tap anywhere to wake</span>
            </div>
          )}

          {wake && (
            <div className={s.wake} onPointerDown={e => e.stopPropagation()}>
              <span className={s.wakeSun} />
              <div className={s.wakeBody}>
                <div className={s.eyebrow}>40 min to New York · {localAt(0.92)} local</div>
                <h3>Good morning,<br /><b>Michael.</b></h3>
                {wake === 'rise' ? (
                  <>
                    <p>Your seat is rising gently. What would you like for breakfast?</p>
                    <div className={s.chips}>
                      {['Continental', 'Eggs Florentine', 'Just coffee'].map(b => <button key={b} className={s.chip} onClick={() => { setBreakfast(b); setWake('chosen'); buzz(16); }}>{b}</button>)}
                    </div>
                  </>
                ) : (
                  <>
                    <p><b>{breakfast}</b> — lovely. It’ll be with you in about 10 minutes.</p>
                    <button className={`${s.chip} ${s.chipOn}`} onClick={() => { setWake(null); setProgress(0.92); setLightLvl(0.55); setSeatPreset('Take-off'); go('Journey'); }}>Continue</button>
                  </>
                )}
              </div>
            </div>
          )}

          {arrived && (
            <div className={s.arrive} onPointerDown={e => e.stopPropagation()}>
              <div className={s.arriveRing}><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" pathLength={1} /></svg><b>JFK</b></div>
              <div className={s.eyebrow}>Landed · {localAt(1)} local · 21°C, clear</div>
              <h3>Welcome to<br /><b>New York.</b></h3>
              <div className={s.arriveGrid}>
                <div><b>B32</b><span>Gate</span></div><div><b>Belt 6</b><span>Baggage</span></div><div><b>16:10</b><span>BOS · T4 · 8 min walk</span></div>
              </div>
              <div className={s.memory}>
                <span>Your flight</span>
                <p><b>{KM.toLocaleString()} km</b> over the Atlantic · watched <b>{film.title}</b> · played <b>{ALBUMS[0].title}</b> · flew past a sunset over Greenland.</p>
              </div>
              <button className={`${s.chip} ${s.chipOn}`} onClick={() => { setArrived(false); setProgress(0.42); buzz(); }}>Thank you</button>
            </div>
          )}

          <NowPlaying np={np} setNp={setNp} vol={vol} setVol={setVol} onMap={() => go('Journey')} />

          {/* demo moments */}
          <button id="demo-toggle" className={s.demoBtn} onPointerDown={e => e.stopPropagation()} onClick={() => setDemo(d => !d)} aria-label="Demo moments">◎</button>
          {demo && (
            <div className={s.demoSheet} onPointerDown={e => e.stopPropagation()}>
              <button className={s.chip} onClick={() => { setDemo(false); setBumpy(true); setTimeout(() => setBumpy(false), 20000); go('Journey'); }}>Bumpy air</button>
              <button className={s.chip} onClick={() => { setDemo(false); setWake('rise'); setSeatPreset('Relax'); buzz(30); }}>Wake-up</button>
              <button className={s.chip} onClick={() => { setDemo(false); setProgress(1); setArrived(true); buzz([30, 60, 30] as any); }}>Arrival</button>
            </div>
          )}

          {needsPerm && <button id="enable-motion" className={s.enable} onPointerDown={e => e.stopPropagation()} onClick={enableMotion}>Tap to feel the motion</button>}
        </div>
      </div>
    </main>
  );
}
