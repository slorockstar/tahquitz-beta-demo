'use client';
// Holo — the cabin screen. A 1080×1920 vertical screen with a round glass dial fused over it.
// Every module is a real 3D scene filling the whole screen (behind the dial too). The screen acts as a window:
// tilt the phone and objects shift in depth behind and in front of the glass. Touch is one simple vocabulary:
//   tap = choose · swipe sideways = next / previous · drag up-down = adjust · pinch (globe) = zoom.
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { geoInterpolate } from 'd3-geo';
import s from './holo.module.css';
import Dial2 from './Dial2';
import type { DialEvent } from './Dial';
import { makeTracks } from './Media';
import HoloMap from './HoloMap';
import EdgeLevers from './EdgeLevers';
import CrewVideo from './CrewVideo';
import GooTransition from './GooTransition';
import { useCrewClock } from './CrewLive';
import { PARTS, type SeatPart, type SeatPose } from './suiteModel';
const Seat3D = dynamic(() => import('./Seat3D'), { ssr: false });
const HoloGlobe = dynamic(() => import('./HoloGlobe'), { ssr: false });
const Lights3D = dynamic(() => import('./Lights3D'), { ssr: false });
const Media3D = dynamic(() => import('./Media3D'), { ssr: false });
const Menu3D = dynamic(() => import('./Menu3D'), { ssr: false });

type Screen = 'home' | 'video' | 'audio' | 'lights' | 'seat';
const RING: { id: Screen | 'crew'; label: string }[] = [
  { id: 'home', label: 'Flight' }, { id: 'video', label: 'Video' }, { id: 'audio', label: 'Audio' },
  { id: 'lights', label: 'Lights' }, { id: 'seat', label: 'Seat' }, { id: 'crew', label: 'Crew' },
];
const ICON: Record<string, React.ReactNode> = {
  home: <><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16" /></>,
  video: <><circle cx="12" cy="12" r="8" /><path d="M10.5 9v6l5-3z" /></>,
  audio: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.2" /></>,
  lights: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>,
  seat: <><path d="M7 4l2 10h8M9 14l-1 6M17 14v6M6 20h13" /></>,
  crew: <><circle cx="12" cy="9" r="3.2" /><path d="M5.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /></>,
};

const LAX = { ll: [-118.41, 33.94] as [number, number] };
const HAM = { ll: [9.99, 53.63] as [number, number] };
const PROGRESS = 0.38, FLIGHT_MIN = 11 * 60 + 5;
const PLANE = (() => { const [lng, lat] = geoInterpolate(LAX.ll, HAM.ll)(PROGRESS); return { lat, lng }; })();

const t = (f: string) => f.replace(/\.(jpg|png)$/, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const ARTISTS = ['Nova Lane', 'The Meridians', 'Ines Okafor', 'Kai Sorensen', 'Lumen Choir', 'Arlo & June', 'Mira Vale', 'Second Coast'];
const AUDIO = ['afterimage', 'blue_note_skies', 'golden_hour_club', 'midnight_bloom', 'moonlit_sonatas', 'neon_tokyo', 'northern_lights_express', 'polar_night', 'rain_on_lisbon', 'satellite_love', 'slow_orbit', 'tidal_hearts']
  .map((f, i) => ({ title: t(f), sub: ARTISTS[i % ARTISTS.length], art: `/handset/basic/${f}.jpg`, tracks: makeTracks(i + 3, 8 + (i % 5)) }));
type Film = { title: string; art: string; series: boolean; year: number; rating: string; len: string; genre: string; blurb: string; cast: string; eps: { name: string; len: string }[] };
const BLURBS = ['A night pilot and a stranded scientist race the dawn across a frozen sea.', 'Three sisters reopen their late father’s harbour bar — and its secrets.', 'When the last lighthouse goes dark, a keeper must choose who to save.', 'An engineer finds a signal hidden in the static of a dying satellite.', 'Neon, rain and one last job in a city that never lands.', 'A quiet lake town, a missing boat, and a summer nobody forgot.', 'A love story told across twelve flights and twelve years.'];
const VIDEO: Film[] = [...['deep_blue_tv', 'harbor_lights', 'last_light', 'midnight_altitude', 'neon_meridian', 'still_waters', 'velvet_horizon'].map(f => ({ f: `/handset/${f}.jpg`, n: f })), ...['action', 'drama', 'scifi'].map(f => ({ f: `/assets/poster_${f}.png`, n: f }))]
  .map((x, i) => ({ title: t(x.n), art: x.f, series: x.n === 'harbor_lights' || x.n === 'still_waters', year: 2021 + (i % 5), rating: ['PG-13', '12', 'PG', '16'][i % 4], len: ['1h 52m', '2h 04m', '1h 38m', '2h 11m'][i % 4], genre: ['Thriller', 'Drama', 'Sci-Fi', 'Romance', 'Mystery'][i % 5], blurb: BLURBS[i % BLURBS.length], cast: ['Ana Ruiz, Tom Hale', 'Lena Vogt, Idris Cole', 'Mia Chen, Jonas Berg'][i % 3], eps: makeTracks(i + 11, 8, true) }));

const LIGHTS = ['Reading', 'Ambient', 'Table'];
const PRESETS: { name: string; pose: SeatPose }[] = [
  { name: 'Upright', pose: { headrest: 0.5, seatback: 0, seat: 0, footrest: 0 } },
  { name: 'Lounge', pose: { headrest: 0.65, seatback: 0.45, seat: 0.4, footrest: 0.55 } },
  { name: 'Bed', pose: { headrest: 0.5, seatback: 1, seat: 1, footrest: 1 } },
];
const PART_LABEL: Record<SeatPart, string> = { headrest: 'Headrest', seatback: 'Recline', seat: 'Seat', footrest: 'Footrest' };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const PAL = ['#00AFCB', '#a78bff', '#ff8fd8', '#7fe3ff', '#ffffff', '#3b49c9'];
type Orb = { x0: number; y0: number; x1: number; y1: number; s: number; d: number; c: string };
const makeBurst = () => {
  const toward = Math.random() < 0.5, fromDial = Math.random() < 0.55;
  const ox = fromDial ? 50 : 20 + Math.random() * 60, oy = fromDial ? 78 : 20 + Math.random() * 50;
  const n = 4 + Math.floor(Math.random() * 5);
  const orbs: Orb[] = Array.from({ length: n }, (_, i) => { const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 45;
    return { x0: ox + (Math.random() - 0.5) * 8, y0: oy + (Math.random() - 0.5) * 8, x1: ox + Math.cos(a) * r, y1: oy + Math.sin(a) * r * 0.8, s: 90 + Math.random() * 240, d: i * (20 + Math.random() * 30), c: PAL[Math.floor(Math.random() * PAL.length)] }; });
  return { key: Date.now(), toward, orbs, enter: ['enterA', 'enterB', 'enterC'][Math.floor(Math.random() * 3)] };
};

type MediaState = { idx: number; open: boolean; track: number; playing: number | null };

export default function HandsetHolo2() {
  const [screen, setScreen] = useState<Screen>('home');
  const [enter, setEnter] = useState('enterA');
  const [burst, setBurst] = useState<ReturnType<typeof makeBurst> | null>(null);
  const [menu, setMenu] = useState(false);
  const [ring, setRing] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [motionOk, setMotionOk] = useState(false);
  const [touch, setTouch] = useState(false);
  const [full, setFull] = useState(false);
  const [a2hs, setA2hs] = useState(false); // iPhone: real full screen only works from the Home Screen
  const standalone = typeof window !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone);
  const toggleFull = async () => {
    const d = document as any, el = document.documentElement as any;
    const req = el.requestFullscreen ?? el.webkitRequestFullscreen, exit = d.exitFullscreen ?? d.webkitExitFullscreen;
    if (!req) { setA2hs(v => !v); return; }                       // iPhone Safari has no fullscreen API
    const on = !(d.fullscreenElement || d.webkitFullscreenElement);
    try { if (on) await req.call(el); else await exit.call(d); setFull(on); } catch { setA2hs(true); }
  };
  const [crewAt, setCrewAt] = useState<number | null>(null);
  const [crewOpen, setCrewOpen] = useState(false);
  const [pill, setPill] = useState(false);
  const pillDrag = useRef<number | null>(null);
  const clock = useCrewClock(crewAt);
  const callCrew = () => { setCrewAt(Date.now()); setCrewOpen(true); setPill(false); setMenu(false); try { navigator.vibrate?.([20, 40, 20]); } catch {} };
  const endCrew = () => { setCrewAt(null); setCrewOpen(false); };
  const [zoom, setZoom] = useState(1);
  const [mapOn, setMapOn] = useState(false);
  const [nudge, setNudge] = useState({ n: 0, k: 0 });
  const [globeKey, setGlobeKey] = useState(0);
  const mapCool = useRef(0);
  const [video, setVideo] = useState<MediaState>({ idx: 2, open: false, track: 0, playing: null });
  const [audio, setAudio] = useState<MediaState>({ idx: 4, open: false, track: 0, playing: null });
  const [lSel, setLSel] = useState(0); const [levels, setLevels] = useState([0.8, 0.35, 0.55]); const last = useRef([0.8, 0.35, 0.55]);
  const [part, setPart] = useState<SeatPart>('seatback'); const [pose, setPose] = useState<SeatPose>(PRESETS[0].pose); const [preset, setPreset] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [shade, setShade] = useState(0.25); // left edge: window shade (0 clear → 1 dark)
  const [temp, setTemp] = useState(0.45);   // right edge: temperature (0 = 18°C → 1 = 26°C)
  // the time-to-destination stroke travels slowly; tilting the phone speeds it up
  const labelRef = useRef<HTMLDivElement>(null); const tiltRef = useRef({ x: 0, y: 0 });
  useEffect(() => { let a = 0, last = performance.now(), id = 0; const f = (now: number) => { const dt = (now - last) / 1000; last = now; const T = tiltRef.current; a = (a + dt * (40 + Math.min(260, (Math.abs(T.x) + Math.abs(T.y)) * 9))) % 360; labelRef.current?.style.setProperty('--eta', `${a}deg`); id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, []);
  const flashT = useRef<any>(null);
  const say = (m: string) => { setFlash(m); clearTimeout(flashT.current); flashT.current = setTimeout(() => setFlash(null), 1200); };

  const base = useRef<{ x: number; y: number } | null>(null);
  const asked = useRef(false);
  const askMotion = () => {
    if (asked.current) return; const DO = (window as any).DeviceOrientationEvent;
    if (typeof DO?.requestPermission !== 'function') { asked.current = true; return; }
    DO.requestPermission().then((r: string) => { if (r === 'granted') { asked.current = true; base.current = null; setMotionOk(true); } }).catch(() => {});
  };
  useEffect(() => {
    setTouch(matchMedia('(pointer: coarse)').matches);
    const ori = (e: DeviceOrientationEvent) => { if (e.beta == null) return; setMotionOk(true); const raw = { x: e.beta ?? 0, y: e.gamma ?? 0 }; if (!base.current) base.current = raw; setTilt({ x: clamp(raw.x - base.current.x, -35, 35), y: clamp(raw.y - base.current.y, -45, 45) }); };
    const mouse = (e: MouseEvent) => setTilt({ x: (e.clientY / innerHeight - 0.5) * 24, y: (e.clientX / innerWidth - 0.5) * 36 });
    addEventListener('deviceorientation', ori); addEventListener('mousemove', mouse);
    return () => { removeEventListener('deviceorientation', ori); removeEventListener('mousemove', mouse); };
  }, []);

  tiltRef.current = tilt;
  const go = useCallback((to: Screen) => {
    setMenu(false); if (to === screen) return;
    const b = makeBurst(); setBurst(b);
    setTimeout(() => { setScreen(to); setEnter(b.enter); setMapOn(false); setZoom(1); }, 860);
    setTimeout(() => setBurst(x => (x?.key === b.key ? null : x)), 1700);
  }, [screen]);

  const isMedia = screen === 'video' || screen === 'audio';
  const mSet = screen === 'video' ? setVideo : setAudio;
  const mLen = screen === 'video' ? VIDEO.length : AUDIO.length;
  const listLen = (m: MediaState) => (screen === 'video' ? VIDEO[m.idx].eps.length : AUDIO[m.idx].tracks.length);
  const hasList = (m: MediaState) => screen === 'audio' || VIDEO[m.idx].series;
  const stepItem = (d: number) => mSet(m => ({ ...m, idx: clamp(m.idx + d, 0, mLen - 1), open: false, track: 0 }));
  const adjust = (d: number) => {
    if (screen === 'lights') setLevels(L => L.map((v, i) => (i === lSel ? clamp(v + d, 0, 1) : v)));
    if (screen === 'seat') setPose(P => ({ ...P, [part]: clamp(P[part] + d, 0, 1) }));
  };

  const onTurn = (n: number) => {
    if (menu) { setRing(r => (r + n + RING.length * 10) % RING.length); return; }
    if (screen === 'home') { if (mapOn) { setNudge(v => ({ n, k: v.k + 1 })); return; } setZoom(z => { const nz = clamp(z + n * 0.12, 1, 3.5); if (nz >= 3.5 && Date.now() > mapCool.current) setMapOn(true); return nz; }); }
    if (isMedia) mSet(m => (m.open && hasList(m) ? { ...m, track: clamp(m.track + n, 0, listLen(m) - 1) } : { ...m, idx: clamp(m.idx + n, 0, mLen - 1), open: false, track: 0 }));
    if (screen === 'lights' || screen === 'seat') adjust(n * 0.05);
  };
  const openMedia = () => mSet(m => (!m.open ? { ...m, open: true } : { ...m, playing: m.playing === m.track ? null : m.track }));
  const onPress = (e: DialEvent) => {
    if (e === 'crew') { crewAt ? endCrew() : callCrew(); return; }
    if (crewOpen && (e === 'center' || e === 'menu')) { setCrewOpen(false); return; }
    if (e === 'menu') {
      if (mapOn) { mapCool.current = Date.now() + 1500; setMapOn(false); setZoom(2.2); setGlobeKey(k => k + 1); return; }
      if (isMedia && (screen === 'video' ? video : audio).open) { mSet(m => ({ ...m, open: false })); return; }
      setMenu(m => !m); setRing(Math.max(0, RING.findIndex(r => r.id === screen))); return;
    }
    if (menu) {
      if (e === 'center') { const r = RING[ring]; if (r.id === 'crew') callCrew(); else go(r.id); }
      if (e === 'prev') setRing(r => (r - 1 + RING.length) % RING.length);
      if (e === 'next') setRing(r => (r + 1) % RING.length);
      return;
    }
    const nav = e === 'prev' ? -1 : e === 'next' ? 1 : 0;
    const playingKind: 'audio' | 'video' | null = audio.playing != null ? 'audio' : video.playing != null ? 'video' : null;
    if (e === 'center' && playingKind && screen !== playingKind) {
      if (playingKind === 'audio') setAudio(a => ({ ...a, open: true }));
      else setVideo(v => ({ ...v, open: true }));
      go(playingKind);
      return;
    }
    if (isMedia) { if (nav) stepItem(nav); if (e === 'center') openMedia(); if (e === 'play') mSet(m => ({ ...m, open: true, playing: m.playing == null ? m.track : null })); return; }
    switch (screen) {
      case 'home': if (e === 'center') { setZoom(3.5); setMapOn(true); } break;
      case 'lights':
        if (nav) setLSel(i => (i + nav + 3) % 3);
        if (e === 'center' || e === 'play') setLevels(L => L.map((v, i) => { if (i !== lSel) return v; if (v > 0) { last.current[i] = v; return 0; } return last.current[i] || 0.7; }));
        break;
      case 'seat':
        if (nav) setPart(p => PARTS[(PARTS.indexOf(p) + nav + PARTS.length) % PARTS.length]);
        if (e === 'center' || e === 'play') { const n = (preset + 1) % PRESETS.length; setPreset(n); setPose(PRESETS[n].pose); say(PRESETS[n].name); }
        break;
    }
  };

  const left = Math.round(FLIGHT_MIN * (1 - PROGRESS));
  const [nowT, setNowT] = useState(0); useEffect(() => { const id = setInterval(() => setNowT(t => t + 1), 1000); return () => clearInterval(id); }, []);
  const m = screen === 'video' ? video : audio;
  const label: Record<Screen, [string, string]> = {
    home: ['LAX → HAM', `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, '0')}m left`],
    video: ['Video', VIDEO[video.idx].title], audio: ['Audio', AUDIO[audio.idx].title],
    lights: [LIGHTS[lSel], `${Math.round(levels[lSel] * 100)}%`],
    seat: [PART_LABEL[part], `${Math.round(pose[part] * 100)}%`],
  };
  const gestureHint: Record<Screen, string> = {
    home: mapOn ? 'Pinch or turn to zoom' : 'Pinch or turn to fly in',
    video: m.open ? 'Centre to play' : 'Swipe · tap to open', audio: m.open ? 'Turn for tracks · centre to play' : 'Swipe · tap to open',
    lights: 'Tap a light · drag up or down', seat: 'Touch a part · drag up or down',
  };

  const film = VIDEO[video.idx], alb = AUDIO[audio.idx];
  const rows = screen === 'audio' ? alb.tracks : film.eps;
  const first = Math.max(0, Math.min(rows.length - 3, m.track - 1));

  return (
    <main className={s.page} onClickCapture={askMotion} onTouchEndCapture={askMotion}>
      <h1 className={s.srOnly}>Tahquitz Holo cabin screen</h1>
      <div className={`${s.stage} ${full ? s.full : ''}`} style={{ ['--hue' as any]: `${tilt.y * 5 + tilt.x * 4}deg`, ['--rx' as any]: `${-tilt.x * 0.35}deg`, ['--ry' as any]: `${tilt.y * 0.35}deg` }}>
        <div className={s.blobs} style={{ transform: `translate3d(${-tilt.y * 0.5}px, ${-tilt.x * 0.5}px, 0)` }} aria-hidden><i /><i /><i /></div>

        {/* the whole screen is one 3D window */}
        <div className={`${s.scene} ${s[enter]} ${menu || crewOpen ? s.recede : ''}`} key={screen}>
          {screen === 'home' && <div className={`${s.globeWrap} ${mapOn ? s.globeOut : ''}`}><HoloGlobe key={globeKey} from={LAX.ll} to={HAM.ll} progress={PROGRESS} zoom={zoom} tilt={tilt} onZoom={z => { setZoom(z); if (z >= 3.4 && Date.now() > mapCool.current) { setZoom(3.5); setMapOn(true); } }} /></div>}
          {isMedia && <Media3D key={screen} video={screen === 'video'} arts={(screen === 'video' ? VIDEO : AUDIO).map(x => x.art)} index={m.idx} tilt={tilt} onIndex={i => mSet(v => ({ ...v, idx: i, open: false, track: 0 }))} onOpen={openMedia} />}
          {screen === 'lights' && <Lights3D levels={levels} sel={lSel} tilt={tilt} onSelect={setLSel} onAdjust={adjust} onSwipe={d => setLSel(i => (i + d + 3) % 3)} />}
          {screen === 'seat' && <Seat3D pose={pose} selected={part} tilt={tilt} onSelect={setPart} onAdjust={adjust} onSwipe={d => setPart(p => PARTS[(PARTS.indexOf(p) + d + PARTS.length) % PARTS.length])} />}
        </div>

        {/* one quiet label at the top — tap it to open the 3D menu (since the dial has no icons) */}
        {!crewOpen && !menu && <div ref={labelRef} className={`${s.label} ${s.labelTap} ${screen === 'home' ? s.labelEta : ''}`} onClick={() => onPress('menu')} key={`${screen}-${label[screen][0]}`}><span>{label[screen][0]}</span><b>{label[screen][1]}</b></div>}

        {/* media info card (glass) */}
        {isMedia && !menu && !crewOpen && <div className={`${s.info} ${m.open ? s.infoOpen : ''}`}>
          {screen === 'video' && !film.series && <>
            <div className={s.infoMeta}>{film.year} · {film.rating} · {film.len} · {film.genre}</div>
            {m.open ? <><p>{film.blurb}</p><div className={s.infoCast}>{film.cast}</div>
              <div className={s.playRow}><span className={s.playBtn}>{m.playing != null ? 'Pause' : 'Play'}</span>{m.playing != null && <i className={s.bar}><b /></i>}</div></>
              : <p className={s.clamp}>{film.blurb}</p>}
          </>}
          {(screen === 'audio' || film.series) && <>
            <div className={s.infoMeta}>{screen === 'audio' ? `${alb.sub} · ${alb.tracks.length} tracks` : `Series · Season 1 · ${film.eps.length} episodes`}</div>
            {m.open && rows.slice(first, first + 3).map((r, k) => { const i = first + k; return <div key={i} className={`${s.row} ${i === m.track ? s.rowOn : ''} ${m.playing === i ? s.rowNow : ''}`}>
              <span className={s.rowNum}>{m.playing === i ? <i className={s.eq}><b /><b /><b /></i> : i + 1}</span><span className={s.rowName}>{r.name.replace(/^\d+\.\s/, '')}</span><span className={s.rowLen}>{r.len}</span></div>; })}
          </>}
        </div>}

        {/* module menu: real glass spheres in 3D */}
        {menu && <div className={s.menu3d}>
          <Menu3D ids={RING.map(r => r.id)} index={ring} tilt={tilt} onIndex={setRing} onChoose={i => { const r = RING[i]; if (r.id === 'crew') callCrew(); else go(r.id); }} />
          <div className={s.menuLabel} key={ring}>{RING[ring].label}</div>
        </div>}

        {/* screen edges: up/down = window shade (left) & temperature (right); quick inward drag = Flight (left) & next section (right) */}
        {!menu && !crewOpen && !mapOn && (() => {
          const order: Screen[] = ['home', 'video', 'audio', 'lights', 'seat'];
          const nextScreen = order[(order.indexOf(screen) + 1) % order.length];
          const nextLabel = RING.find(r => r.id === nextScreen)!.label;
          return <EdgeLevers shade={shade} temp={temp} nextLabel={nextLabel} onShade={setShade} onTemp={setTemp} onHome={() => go('home')} onNext={() => go(nextScreen)} />;
        })()}

        {/* the map is warmed up (hidden) once you start zooming in, then cross-fades in on hand-over */}
        {screen === 'home' && (mapOn || zoom > 1.8) && <HoloMap key={globeKey} active={mapOn} start={PLANE} nudge={nudge} onExit={() => { mapCool.current = Date.now() + 1500; setMapOn(false); setZoom(2.2); setGlobeKey(k => k + 1); }} />}

        {crewOpen && crewAt != null && <CrewVideo arrived={clock.arrived} left={clock.left} tilt={tilt} onCancel={() => { endCrew(); say(clock.arrived ? 'Thank you' : 'Call cancelled'); }} />}

        {/* header pill: pull down to call; becomes a live activity while crew is coming */}
        <div className={`${s.pill} ${pill ? s.pillOpen : ''} ${crewAt != null ? s.pillLive : ''}`}
          onPointerDown={e => { e.stopPropagation(); pillDrag.current = e.clientY; }}
          onPointerMove={e => { if (pillDrag.current != null && e.clientY - pillDrag.current > 30 && crewAt == null) { setPill(true); pillDrag.current = null; } }}
          onPointerUp={e => { e.stopPropagation(); if (pillDrag.current != null) { if (crewAt != null) setCrewOpen(o => !o); else setPill(p => !p); } pillDrag.current = null; }}>
          {crewAt == null ? <><span className={s.pillDot} /><span className={s.pillLabel}>Crew</span></>
            : <><span className={s.pillAvatar}>A</span><span className={s.pillLabel}>{clock.arrived ? 'Here' : 'Anna'}</span>
                <svg className={s.pillEta} viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" /><circle cx="18" cy="18" r="15" style={{ strokeDashoffset: 94.2 * (1 - clock.k) }} /><text x="18" y="22">{clock.arrived ? '✓' : clock.left}</text></svg></>}
          <div className={s.pillBody}>
            <button id="crew-call" onPointerUp={e => { e.stopPropagation(); callCrew(); }}>Call crew</button>
            <button className={s.pillGhost} onPointerUp={e => { e.stopPropagation(); setPill(false); }}>Not now</button>
          </div>
        </div>
        {a2hs && <div className={s.a2hs} onClick={() => setA2hs(false)}><b>Full screen on iPhone</b><span>Tap <svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8" /></svg> Share, then <em>Add to Home Screen</em>. Open it from your Home Screen and it fills the whole display.</span></div>}
        {!standalone && <button id="holo-full" className={s.fullBtn} onClick={toggleFull} aria-label="Full screen"><svg viewBox="0 0 24 24">{full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>}
        {flash && <div className={s.flash} key={flash}>{flash}</div>}

        {/* transition: holographic drops drift together, merge (gooey) into one shape that swells over the screen */}
        {/* transition: organic holographic drops fuse into one swelling shape */}
        {burst && <GooTransition key={burst.key} seed={burst.key} ox={burst.orbs[0].x0} oy={burst.orbs[0].y0} dur={1650} calm />}

        <div className={s.hint}>{menu ? 'Turn · centre to open' : crewOpen ? 'Tilt to look around' : gestureHint[screen]}</div>
        {touch && !motionOk && <button id="holo-tilt" className={s.tiltBtn} onClick={() => { asked.current = false; askMotion(); }}>Enable 3D</button>}
        <Dial2 onTurn={onTurn} onPress={onPress} arc={audio.playing != null || video.playing != null ? (nowT % 180) / 180 : PROGRESS}
          center={audio.playing != null ? <><img src={AUDIO[audio.idx].art} alt="" className={s.dwArt} /><span className={s.dwCap}>Now playing</span></>
            : video.playing != null ? <><img src={VIDEO[video.idx].art} alt="" className={s.dwArt} /><span className={s.dwCap}>Now playing</span></>
            : <><b className={s.dwBig}>{Math.floor(left / 60)}h {String(left % 60).padStart(2, '0')}</b><span className={s.dwCap}>to Hamburg</span></>} />
      </div>
    </main>
  );
}
