'use client';
// Holo — the cabin screen. A 1080×1920 vertical screen with a round glass dial fused over it.
// Clean iOS-style glass UI floating over a soft iridescent backdrop; the phone's tilt adds real depth (parallax + 3D scenes).
// Modules: Home (3D holo globe LAX→HAM → Google map down to CCH), Video, Audio, Lights, Seat, plus live Crew Call.
// Add ?dev to the URL to see the 3D depth box used for layout.
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { geoInterpolate } from 'd3-geo';
import s from './holo.module.css';
import Dial, { type DialEvent } from './Dial';
import Media, { makeTracks, type MediaItem } from './Media';
import HoloMap from './HoloMap';
import CrewLive, { useCrewClock } from './CrewLive';
import { PARTS, type SeatPart, type SeatPose } from './Seat3D';
const Seat3D = dynamic(() => import('./Seat3D'), { ssr: false });
const HoloGlobe = dynamic(() => import('./HoloGlobe'), { ssr: false });
const Lights3D = dynamic(() => import('./Lights3D'), { ssr: false });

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

const LAX = { ll: [-118.41, 33.94] as [number, number], label: 'LAX' };
const HAM = { ll: [9.99, 53.63] as [number, number], label: 'HAM' };
const PROGRESS = 0.38, FLIGHT_MIN = 11 * 60 + 5;
const PLANE = (() => { const [lng, lat] = geoInterpolate(LAX.ll, HAM.ll)(PROGRESS); return { lat, lng }; })();

const t = (f: string) => f.replace(/\.(jpg|png)$/, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const ARTISTS = ['Nova Lane', 'The Meridians', 'Ines Okafor', 'Kai Sorensen', 'Lumen Choir', 'Arlo & June', 'Mira Vale', 'Second Coast'];
const AUDIO: MediaItem[] = ['afterimage', 'blue_note_skies', 'golden_hour_club', 'midnight_bloom', 'moonlit_sonatas', 'neon_tokyo', 'northern_lights_express', 'polar_night', 'rain_on_lisbon', 'satellite_love', 'slow_orbit', 'tidal_hearts']
  .map((f, i) => ({ title: t(f), sub: ARTISTS[i % ARTISTS.length], art: `/handset/basic/${f}.jpg`, tracks: makeTracks(i + 3, 8 + (i % 5)) }));
const VIDEO: MediaItem[] = [...['deep_blue_tv', 'harbor_lights', 'last_light', 'midnight_altitude', 'neon_meridian', 'still_waters', 'velvet_horizon'].map(f => ({ f: `/handset/${f}.jpg`, n: f })),
  ...['action', 'drama', 'scifi'].map(f => ({ f: `/assets/poster_${f}.png`, n: f }))]
  .map((x, i) => ({ title: t(x.n), sub: ['Film · 1h 52m', 'Series · Season 1', 'Film · 2h 04m', 'Documentary · 58m'][i % 4], art: x.f, tracks: makeTracks(i + 11, 6 + (i % 4), true) }));

const LIGHTS = ['Reading', 'Ambient', 'Table'];
const PRESETS: { name: string; pose: SeatPose }[] = [
  { name: 'Upright', pose: { headrest: 0.5, seatback: 0, seat: 0, footrest: 0 } },
  { name: 'Lounge', pose: { headrest: 0.65, seatback: 0.45, seat: 0.4, footrest: 0.55 } },
  { name: 'Bed', pose: { headrest: 0.5, seatback: 1, seat: 1, footrest: 1 } },
];
const PART_LABEL: Record<SeatPart, string> = { headrest: 'Headrest', seatback: 'Seatback', seat: 'Seat', footrest: 'Footrest' };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// transition burst — every one is different: count, size, colours, origin and depth direction
const PAL = ['#00AFCB', '#a78bff', '#ff8fd8', '#7fe3ff', '#ffffff', '#3b49c9'];
type Orb = { x0: number; y0: number; x1: number; y1: number; s: number; d: number; c: string };
const makeBurst = () => {
  const toward = Math.random() < 0.5, fromDial = Math.random() < 0.55;
  const ox = fromDial ? 50 : 20 + Math.random() * 60, oy = fromDial ? 78 : 20 + Math.random() * 50;
  const n = 5 + Math.floor(Math.random() * 8);
  const orbs: Orb[] = Array.from({ length: n }, (_, i) => { const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 45;
    return { x0: ox + (Math.random() - 0.5) * 8, y0: oy + (Math.random() - 0.5) * 8, x1: ox + Math.cos(a) * r, y1: oy + Math.sin(a) * r * 0.8, s: 90 + Math.random() * 260, d: i * (20 + Math.random() * 30), c: PAL[Math.floor(Math.random() * PAL.length)] }; });
  return { key: Date.now(), toward, orbs, enter: ['enterA', 'enterB', 'enterC'][Math.floor(Math.random() * 3)] };
};

type MediaState = { idx: number; list: boolean; track: number; playing: number | null };
const DEPTH = Array.from({ length: 16 }, (_, i) => { const z = [0.15, 0.6, 1.4][i % 3]; return { x: (i * 37 + 11) % 100, y: (i * 53 + 7) % 92, r: z > 1 ? 40 + (i % 4) * 18 : z > 0.5 ? 14 + (i % 3) * 6 : 4 + (i % 3) * 2, b: z > 1 ? 6 : z > 0.5 ? 1.5 : 0, z }; });

export default function HandsetHolo() {
  const [screen, setScreen] = useState<Screen>('home');
  const [enter, setEnter] = useState('enterA');
  const [burst, setBurst] = useState<ReturnType<typeof makeBurst> | null>(null);
  const [menu, setMenu] = useState(false);
  const [ring, setRing] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [motionOk, setMotionOk] = useState(false);
  const [touch, setTouch] = useState(false);
  const [dev, setDev] = useState(false);
  const [full, setFull] = useState(false);
  const toggleFull = async () => { const on = !full; setFull(on); try { if (on) await document.documentElement.requestFullscreen?.(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch {} };
  // crew: live activity
  const [crewAt, setCrewAt] = useState<number | null>(null);
  const [crewOpen, setCrewOpen] = useState(false);
  const [pill, setPill] = useState(false);
  const pillDrag = useRef<number | null>(null);
  const clock = useCrewClock(crewAt);
  const callCrew = () => { setCrewAt(Date.now()); setCrewOpen(true); setPill(false); setMenu(false); try { navigator.vibrate?.([20, 40, 20]); } catch {} };
  const endCrew = () => { setCrewAt(null); setCrewOpen(false); };
  // home
  const [zoom, setZoom] = useState(1);
  const [mapOn, setMapOn] = useState(false);
  const [nudge, setNudge] = useState({ n: 0, k: 0 });
  const [globeKey, setGlobeKey] = useState(0);
  // media
  const [video, setVideo] = useState<MediaState>({ idx: 2, list: false, track: 0, playing: null });
  const [audio, setAudio] = useState<MediaState>({ idx: 4, list: false, track: 0, playing: null });
  // lights
  const [lSel, setLSel] = useState(0); const [levels, setLevels] = useState([0.8, 0.35, 0.55]); const last = useRef([0.8, 0.35, 0.55]);
  // seat
  const [part, setPart] = useState<SeatPart>('seatback'); const [pose, setPose] = useState<SeatPose>(PRESETS[0].pose); const [preset, setPreset] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const flashT = useRef<any>(null);
  const say = (m: string) => { setFlash(m); clearTimeout(flashT.current); flashT.current = setTimeout(() => setFlash(null), 1200); };

  // gyroscope (iOS needs a tap to grant it), mouse on desktop
  const base = useRef<{ x: number; y: number } | null>(null);
  const asked = useRef(false);
  const askMotion = () => {
    if (asked.current) return; const DO = (window as any).DeviceOrientationEvent;
    if (typeof DO?.requestPermission !== 'function') { asked.current = true; return; }
    DO.requestPermission().then((r: string) => { if (r === 'granted') { asked.current = true; base.current = null; setMotionOk(true); } }).catch(() => {});
  };
  useEffect(() => {
    setTouch(matchMedia('(pointer: coarse)').matches); setDev(new URLSearchParams(location.search).has('dev'));
    const ori = (e: DeviceOrientationEvent) => { if (e.beta == null) return; setMotionOk(true); const raw = { x: e.beta ?? 0, y: e.gamma ?? 0 }; if (!base.current) base.current = raw; setTilt({ x: clamp(raw.x - base.current.x, -35, 35), y: clamp(raw.y - base.current.y, -45, 45) }); };
    const mouse = (e: MouseEvent) => setTilt({ x: (e.clientY / innerHeight - 0.5) * 24, y: (e.clientX / innerWidth - 0.5) * 36 });
    addEventListener('deviceorientation', ori); addEventListener('mousemove', mouse);
    return () => { removeEventListener('deviceorientation', ori); removeEventListener('mousemove', mouse); };
  }, []);

  const go = useCallback((to: Screen) => {
    setMenu(false); if (to === screen) return;
    const b = makeBurst(); setBurst(b);
    setTimeout(() => { setScreen(to); setEnter(b.enter); setMapOn(false); setZoom(1); }, 430);
    setTimeout(() => setBurst(x => (x?.key === b.key ? null : x)), 1300);
  }, [screen]);

  const media = screen === 'video' ? { st: video, set: setVideo, items: VIDEO } : screen === 'audio' ? { st: audio, set: setAudio, items: AUDIO } : null;

  const onTurn = (n: number) => {
    if (menu) { setRing(r => (r + n + RING.length * 10) % RING.length); return; }
    if (screen === 'home') {
      if (mapOn) { setNudge(v => ({ n, k: v.k + 1 })); return; }
      setZoom(z => { const nz = clamp(z + n * 0.12, 1, 3.5); if (nz >= 3.5) setMapOn(true); return nz; });
    }
    if (media) media.set(m => m.list ? { ...m, track: clamp(m.track + n, 0, media.items[m.idx].tracks.length - 1) } : { ...m, idx: clamp(m.idx + n, 0, media.items.length - 1), track: 0 });
    if (screen === 'lights') setLevels(L => L.map((v, i) => (i === lSel ? clamp(v + n * 0.05, 0, 1) : v)));
    if (screen === 'seat') setPose(P => ({ ...P, [part]: clamp(P[part] + n * 0.05, 0, 1) }));
  };
  const onPress = (e: DialEvent) => {
    if (e === 'crew') { crewAt ? endCrew() : callCrew(); return; }
    if (crewOpen && (e === 'center' || e === 'menu')) { setCrewOpen(false); return; }
    if (e === 'menu') {
      if (mapOn) { setMapOn(false); setZoom(3); setGlobeKey(k => k + 1); return; }
      if (media?.st.list) { media.set(m => ({ ...m, list: false })); return; }
      setMenu(m => !m); setRing(Math.max(0, RING.findIndex(r => r.id === screen))); return;
    }
    if (menu) {
      if (e === 'center') { const r = RING[ring]; if (r.id === 'crew') callCrew(); else go(r.id); }
      if (e === 'prev') setRing(r => (r - 1 + RING.length) % RING.length);
      if (e === 'next') setRing(r => (r + 1) % RING.length);
      return;
    }
    const nav = e === 'prev' ? -1 : e === 'next' ? 1 : 0;
    if (media) {
      if (nav) media.set(m => ({ ...m, idx: clamp(m.idx + nav, 0, media.items.length - 1), list: false, track: 0 }));
      if (e === 'center') media.set(m => m.list ? { ...m, playing: m.playing === m.track ? null : m.track } : { ...m, list: true });
      if (e === 'play') media.set(m => ({ ...m, playing: m.playing == null ? m.track : null }));
      return;
    }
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
  const mediaHint = (m: MediaState) => (m.list ? 'Turn for tracks · centre to play · MENU back' : 'Turn to browse · centre for tracks');
  const hint: Record<Screen, string> = {
    home: mapOn ? 'Turn to zoom · MENU for globe' : 'Turn the dial to fly in',
    video: mediaHint(video), audio: mediaHint(audio),
    lights: '⏮ ⏭ choose · turn to dim · centre on/off',
    seat: 'Tap a part · turn to adjust · centre presets',
  };
  const par = { transform: `translate3d(${tilt.y * 0.25}px, ${tilt.x * 0.25}px, 0)` }; // gentle parallax for glass UI

  return (
    <main className={s.page} onClickCapture={askMotion} onTouchEndCapture={askMotion}>
      <h1 className={s.srOnly}>Tahquitz Holo cabin screen</h1>
      <div className={`${s.stage} ${full ? s.full : ''}`} style={{ ['--hue' as any]: `${tilt.y * 4 + tilt.x * 3}deg`, ['--gx' as any]: `${50 + tilt.y * 1.2}%`, ['--gy' as any]: `${50 + tilt.x * 1.2}%` }}>
        <div className={s.blobs} style={{ transform: `translate3d(${-tilt.y * 0.6}px, ${-tilt.x * 0.6}px, 0)` }} aria-hidden><i /><i /><i /></div>
        {/* iridescent bokeh spheres on three depth planes: far ones barely move, near ones swing with the tilt */}
        <div className={s.depth} aria-hidden>{DEPTH.map((d, i) => <i key={i} style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.r, height: d.r, filter: `blur(${d.b}px)`, animationDelay: `${-i * 1.7}s`, transform: `translate3d(${tilt.y * d.z}px, ${tilt.x * d.z}px, 0)` }} />)}</div>
        <div className={s.portal}>
          <div className={s.box} style={{ transform: `rotateX(${-tilt.x * 0.2}deg) rotateY(${tilt.y * 0.2}deg)` }}>
            {dev && <><i className={`${s.wall} ${s.wBack}`} /><i className={`${s.wall} ${s.wL}`} /><i className={`${s.wall} ${s.wR}`} /><i className={`${s.wall} ${s.wT}`} /><i className={`${s.wall} ${s.wB}`} /></>}
            <div className={`${s.content} ${s[enter]} ${menu || crewOpen ? s.recede : ''}`} key={screen}>
              {screen === 'home' && <>
                <div className={s.head} style={par}><span>LAX <em>→</em> HAM</span><b>{Math.floor(left / 60)}h {String(left % 60).padStart(2, '0')}m left</b></div>
                <div className={s.globe}><HoloGlobe key={globeKey} from={LAX.ll} to={HAM.ll} progress={PROGRESS} zoom={zoom} tilt={tilt} onZoom={z => { setZoom(z); if (z >= 3.4) { setZoom(3.5); setMapOn(true); } }} /></div>
              </>}
              {media && <Media kind={screen as 'audio' | 'video'} items={media.items} index={media.st.idx} list={media.st.list} track={media.st.track} playing={media.st.playing} tilt={tilt} />}
              {screen === 'lights' && <>
                <div className={s.scene3d}><Lights3D levels={levels} sel={lSel} tilt={tilt} /></div>
                <div className={s.glassChips} style={par}>{LIGHTS.map((n, i) => <button key={n} className={i === lSel ? s.chipOn : ''} onClick={() => setLSel(i)}>
                  <i style={{ background: levels[i] > 0 ? `rgba(255,190,90,${0.35 + levels[i] * 0.65})` : '#2a2c31' }} />{n}<b>{Math.round(levels[i] * 100)}%</b></button>)}</div>
              </>}
              {screen === 'seat' && <>
                <div className={s.scene3d}><Seat3D pose={pose} selected={part} tilt={tilt} onSelect={setPart} /></div>
                <div className={s.glassChips} style={par}>{PARTS.map(p => <button key={p} className={p === part ? s.chipOn : ''} onClick={() => setPart(p)}>{PART_LABEL[p]}<b>{Math.round(pose[p] * 100)}%</b></button>)}</div>
              </>}
            </div>
            <div className={`${s.ring} ${menu ? s.ringOpen : ''}`} aria-hidden={!menu}>
              {RING.map((r, i) => { let d = i - ring; if (d > 3) d -= 6; if (d < -3) d += 6; const a = d * (Math.PI * 2 / RING.length);
                return <button key={r.id} className={`${s.ringItem} ${d === 0 ? s.ringOn : ''}`} onClick={() => { setRing(i); if (r.id === 'crew') callCrew(); else go(r.id); }}
                  style={{ transform: `translateX(${Math.sin(a) * 170}px) translateY(${(1 - Math.cos(a)) * -40}px) translateZ(${Math.cos(a) * 160 - 60}px)`, opacity: Math.cos(a) * 0.5 + 0.55 }}>
                  <svg viewBox="0 0 24 24">{ICON[r.id]}</svg><span>{r.label}</span></button>; })}
            </div>
          </div>
        </div>

        {screen === 'home' && mapOn && <HoloMap start={PLANE} nudge={nudge} onExit={() => { setMapOn(false); setZoom(3); setGlobeKey(k => k + 1); }} />}

        {crewOpen && crewAt != null && <CrewLive k={clock.k} left={clock.left} arrived={clock.arrived} tilt={tilt} onCancel={() => { endCrew(); say(clock.arrived ? 'Thank you' : 'Call cancelled'); }} />}

        {/* header pill: soft button → pull down to call; becomes a Live Activity while crew is coming */}
        <div className={`${s.pill} ${pill ? s.pillOpen : ''} ${crewAt != null ? s.pillLive : ''}`}
          onPointerDown={e => { e.stopPropagation(); pillDrag.current = e.clientY; }}
          onPointerMove={e => { if (pillDrag.current != null && e.clientY - pillDrag.current > 30 && crewAt == null) { setPill(true); pillDrag.current = null; } }}
          onPointerUp={e => { e.stopPropagation(); if (pillDrag.current != null) { if (crewAt != null) setCrewOpen(o => !o); else setPill(p => !p); } pillDrag.current = null; }}>
          {crewAt == null ? <><span className={s.pillDot} /><span className={s.pillLabel}>Crew</span></>
            : <><span className={s.pillAvatar}>A</span><span className={s.pillLabel}>{clock.arrived ? 'Anna is here' : 'Anna'}</span>
                <svg className={s.pillEta} viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" /><circle cx="18" cy="18" r="15" style={{ strokeDashoffset: 94.2 * (1 - clock.k) }} /><text x="18" y="22">{clock.arrived ? '✓' : clock.left}</text></svg></>}
          <div className={s.pillBody}>
            <button id="crew-call" onPointerUp={e => { e.stopPropagation(); callCrew(); }}>Call crew</button>
            <button className={s.pillGhost} onPointerUp={e => { e.stopPropagation(); setPill(false); }}>Not now</button>
          </div>
        </div>
        <button id="holo-full" className={s.fullBtn} onClick={toggleFull} aria-label="Full screen"><svg viewBox="0 0 24 24">{full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>
        {flash && <div className={s.flash} key={flash}>{flash}</div>}

        {burst && <div className={`${s.burst} ${burst.toward ? s.toward : s.away}`} key={burst.key}>
          {burst.orbs.map((o, i) => <i key={i} style={{ left: `${o.x0}%`, top: `${o.y0}%`, width: o.s, height: o.s, margin: -o.s / 2, background: `radial-gradient(circle at 35% 30%, #fff8, ${o.c} 45%, ${o.c}00 72%)`, animationDelay: `${o.d}ms`, ['--dx' as any]: `${o.x1 - o.x0}cqw`, ['--dy' as any]: `${o.y1 - o.y0}cqh` }} />)}
        </div>}

        <div className={s.hint}>{menu ? 'Turn to choose · centre to open' : crewOpen ? 'Centre or MENU to minimise' : hint[screen]}</div>
        {touch && !motionOk && <button id="holo-tilt" className={s.tiltBtn} onClick={() => { asked.current = false; askMotion(); }}>Enable 3D</button>}
        <Dial onTurn={onTurn} onPress={onPress} />
      </div>
    </main>
  );
}
