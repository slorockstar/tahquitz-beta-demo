'use client';
// Holo — the cabin screen as a holographic portal. A 1080×1920 vertical screen with a round milled-glass dial
// fused over it. Everything floats inside a dotted 3D "portal" box that the phone's gyroscope swings in real time.
// Modules: Home (globe LAX→HAM → Google map down to CCH), Video, Audio, Lights (Reading/Ambient/Table), Seat (live 3D pod),
// plus Crew Call. Changes between modules are bursts of spheres that are different every time.
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { geoInterpolate } from 'd3-geo';
import s from './holo.module.css';
import Dial, { type DialEvent } from './Dial';
import Shelf, { type ShelfItem } from './Shelf';
import HoloMap from './HoloMap';
import { PARTS, type SeatPart, type SeatPose } from './Seat3D';
const Seat3D = dynamic(() => import('./Seat3D'), { ssr: false });
const HoloGlobe = dynamic(() => import('./HoloGlobe'), { ssr: false });
const CrewHolo = dynamic(() => import('./CrewHolo'), { ssr: false });

type Screen = 'home' | 'video' | 'audio' | 'lights' | 'seat';
const RING: { id: Screen | 'crew'; label: string }[] = [
  { id: 'home', label: 'Flight' }, { id: 'video', label: 'Video' }, { id: 'audio', label: 'Audio' },
  { id: 'lights', label: 'Lights' }, { id: 'seat', label: 'Seat' }, { id: 'crew', label: 'Crew Call' },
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
const MOMENTS = [{ t: 0.12, label: 'Dinner' }, { t: 0.5, label: 'Rest' }, { t: 0.88, label: 'Breakfast' }];

const t = (f: string) => f.replace(/\.(jpg|png)$/, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const AUDIO: ShelfItem[] = ['afterimage', 'blue_note_skies', 'golden_hour_club', 'midnight_bloom', 'moonlit_sonatas', 'neon_tokyo', 'northern_lights_express', 'polar_night', 'rain_on_lisbon', 'satellite_love', 'slow_orbit', 'spice_stardust', 'tidal_hearts', 'velocity', 'copper_sun', 'lantern_songs']
  .map((f, i) => ({ title: t(f), sub: ['Lo-fi', 'Jazz', 'Soul', 'Ambient', 'Classical', 'City Pop', 'Electronic', 'Nordic'][i % 8], art: `/handset/basic/${f}.jpg` }));
const VIDEO: ShelfItem[] = [...['deep_blue_tv', 'harbor_lights', 'last_light', 'midnight_altitude', 'neon_meridian', 'still_waters', 'velvet_horizon'].map(f => ({ f: `/handset/${f}.jpg`, n: f })),
  ...['action', 'comedy', 'drama', 'scifi', 'thriller'].map(f => ({ f: `/assets/poster_${f}.png`, n: f }))]
  .map((x, i) => ({ title: t(x.n), sub: ['Film · 1h 52m', 'Series · S1', 'Film · 2h 04m', 'Documentary'][i % 4], art: x.f }));

const LIGHTS = ['Reading', 'Ambient', 'Table'];
const PRESETS: { name: string; pose: SeatPose }[] = [
  { name: 'Upright', pose: { headrest: 0.5, seatback: 0, seat: 0, footrest: 0 } },
  { name: 'Lounge', pose: { headrest: 0.65, seatback: 0.45, seat: 0.4, footrest: 0.55 } },
  { name: 'Bed', pose: { headrest: 0.5, seatback: 1, seat: 1, footrest: 1 } },
];
const PART_LABEL: Record<SeatPart, string> = { headrest: 'Headrest', seatback: 'Seatback', seat: 'Seat', footrest: 'Footrest' };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mix = (a: string, b: string, k: number) => { const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * k)).join(',')})`; };

// transition burst — every one is different: count, size, colours, origin and depth direction
const PAL = ['#05164D', '#00AFCB', '#0a2a6e', '#7fd8e8', '#ffffff', '#1c3f9e', '#00AFCB'];
type Orb = { x0: number; y0: number; x1: number; y1: number; s: number; d: number; c: string };
const makeBurst = () => {
  const toward = Math.random() < 0.5, fromDial = Math.random() < 0.55;
  const ox = fromDial ? 50 : 20 + Math.random() * 60, oy = fromDial ? 78 : 20 + Math.random() * 50;
  const n = 5 + Math.floor(Math.random() * 8);
  const orbs: Orb[] = Array.from({ length: n }, (_, i) => { const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 45;
    return { x0: ox + (Math.random() - 0.5) * 8, y0: oy + (Math.random() - 0.5) * 8, x1: ox + Math.cos(a) * r, y1: oy + Math.sin(a) * r * 0.8, s: 90 + Math.random() * 260, d: i * (20 + Math.random() * 30), c: PAL[Math.floor(Math.random() * PAL.length)] }; });
  return { key: Date.now(), toward, orbs, enter: ['enterA', 'enterB', 'enterC'][Math.floor(Math.random() * 3)] };
};

export default function HandsetHolo() {
  const [screen, setScreen] = useState<Screen>('home');
  const [enter, setEnter] = useState('enterA');
  const [burst, setBurst] = useState<ReturnType<typeof makeBurst> | null>(null);
  const [menu, setMenu] = useState(false);
  const [ring, setRing] = useState(0);
  const [crew, setCrew] = useState(false);
  const [pill, setPill] = useState(false); // header soft button expanded (tap or pull down)
  const pillDrag = useRef<number | null>(null);
  const [full, setFull] = useState(false);
  const toggleFull = async () => { const on = !full; setFull(on); try { if (on) await document.documentElement.requestFullscreen?.(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch {} };
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [motionOk, setMotionOk] = useState(false);
  const [touch, setTouch] = useState(false);
  // home
  const [zoom, setZoom] = useState(1);
  const [mapOn, setMapOn] = useState(false);
  const [nudge, setNudge] = useState({ n: 0, k: 0 });
  const [globeKey, setGlobeKey] = useState(0);
  // media
  const [vIdx, setVIdx] = useState(3); const [vPlay, setVPlay] = useState(false);
  const [aIdx, setAIdx] = useState(4); const [aPlay, setAPlay] = useState(false);
  // lights
  const [lSel, setLSel] = useState(0); const [levels, setLevels] = useState([0.8, 0.35, 0.55]); const last = useRef([0.8, 0.35, 0.55]);
  // seat
  const [part, setPart] = useState<SeatPart>('seatback'); const [pose, setPose] = useState<SeatPose>(PRESETS[0].pose); const [preset, setPreset] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const say = (m: string) => { setFlash(m); clearTimeout((say as any).t); (say as any).t = setTimeout(() => setFlash(null), 1200); };

  // gyroscope (iOS needs a tap to grant it), mouse on desktop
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

  const go = useCallback((to: Screen) => {
    setMenu(false); if (to === screen) return;
    const b = makeBurst(); setBurst(b);
    setTimeout(() => { setScreen(to); setEnter(b.enter); setMapOn(false); setZoom(1); }, 430);
    setTimeout(() => setBurst(x => (x?.key === b.key ? null : x)), 1300);
  }, [screen]);

  const onTurn = (n: number) => {
    if (crew) return;
    if (menu) { setRing(r => (r + n + RING.length * 10) % RING.length); return; }
    if (screen === 'home') {
      if (mapOn) { setNudge(v => ({ n, k: v.k + 1 })); return; }
      setZoom(z => { const nz = clamp(z + n * 0.12, 1, 3.5); if (nz >= 3.5) setMapOn(true); return nz; });
    }
    if (screen === 'video') setVIdx(i => clamp(i + n, 0, VIDEO.length - 1));
    if (screen === 'audio') setAIdx(i => clamp(i + n, 0, AUDIO.length - 1));
    if (screen === 'lights') setLevels(L => L.map((v, i) => (i === lSel ? clamp(v + n * 0.05, 0, 1) : v)));
    if (screen === 'seat') setPose(P => ({ ...P, [part]: clamp(P[part] + n * 0.05, 0, 1) }));
  };
  const onPress = (e: DialEvent) => {
    if (e === 'crew') { setCrew(true); setMenu(false); return; }
    if (crew) { if (e === 'center' || e === 'menu') { setCrew(false); say('Call cancelled'); } return; }
    if (e === 'menu') {
      if (mapOn) { setMapOn(false); setZoom(3); setGlobeKey(k => k + 1); return; }
      setMenu(m => !m); setRing(Math.max(0, RING.findIndex(r => r.id === screen))); return;
    }
    if (menu) {
      if (e === 'center') { const r = RING[ring]; if (r.id === 'crew') { setCrew(true); setMenu(false); } else go(r.id); }
      if (e === 'prev') setRing(r => (r - 1 + RING.length) % RING.length);
      if (e === 'next') setRing(r => (r + 1) % RING.length);
      return;
    }
    const nav = e === 'prev' ? -1 : e === 'next' ? 1 : 0;
    switch (screen) {
      case 'home': if (e === 'center') { setZoom(3.5); setMapOn(true); } break;
      case 'video': if (nav) setVIdx(i => clamp(i + nav, 0, VIDEO.length - 1)); if (e === 'center' || e === 'play') setVPlay(p => !p); break;
      case 'audio': if (nav) setAIdx(i => clamp(i + nav, 0, AUDIO.length - 1)); if (e === 'center' || e === 'play') setAPlay(p => !p); break;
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
  const hint: Record<Screen, string> = {
    home: mapOn ? 'Turn to zoom · MENU for globe' : 'Turn the dial to fly in',
    video: vPlay ? 'Centre to pause' : 'Turn to browse · centre to play',
    audio: aPlay ? 'Centre to pause' : 'Turn to browse · centre to play',
    lights: '⏮ ⏭ choose · turn to dim · centre on/off',
    seat: 'Tap a part or ⏮ ⏭ · turn to adjust · centre presets',
  };

  return (
    <main className={s.page} onClickCapture={askMotion} onTouchEndCapture={askMotion}>
      <h1 className={s.srOnly}>Tahquitz Holo cabin screen</h1>
      <div className={`${s.stage} ${full ? s.full : ''}`}>
        {/* the holographic portal: dotted walls receding into the screen, swung by the gyroscope */}
        <div className={s.portal}>
          <div className={s.box} style={{ transform: `rotateX(${-tilt.x * 0.35}deg) rotateY(${tilt.y * 0.35}deg)` }}>
            <i className={`${s.wall} ${s.wBack}`} /><i className={`${s.wall} ${s.wL}`} /><i className={`${s.wall} ${s.wR}`} /><i className={`${s.wall} ${s.wT}`} /><i className={`${s.wall} ${s.wB}`} />
            <div className={`${s.content} ${s[enter]} ${menu ? s.recede : ''}`} key={screen}>
              {screen === 'home' && <>
                <div className={s.head}><span>LAX <em>→</em> HAM</span><b>{Math.floor(left / 60)}h {String(left % 60).padStart(2, '0')}m left</b></div>
                <div className={s.globe}><HoloGlobe key={globeKey} from={LAX.ll} to={HAM.ll} progress={PROGRESS} zoom={zoom} tilt={tilt} onZoom={z => { setZoom(z); if (z >= 3.4) { setZoom(3.5); setMapOn(true); } }} /></div>
              </>}
              {screen === 'video' && <><div className={s.head}><span>Video</span><b>{VIDEO.length} titles</b></div><Shelf kind="video" items={VIDEO} index={vIdx} playing={vPlay} tilt={tilt} /></>}
              {screen === 'audio' && <><div className={s.head}><span>Audio</span><b>{aPlay ? 'Now playing' : `${AUDIO.length} albums`}</b></div><Shelf kind="audio" items={AUDIO} index={aIdx} playing={aPlay} tilt={tilt} /></>}
              {screen === 'lights' && <>
                <div className={s.head}><span>Lights</span><b>{LIGHTS[lSel]} · {Math.round(levels[lSel] * 100)}%</b></div>
                <div className={s.lights}>{LIGHTS.map((n, i) => { const d = ((i - lSel + 4) % 3) - 1; const v = levels[i]; const col = mix('#24262b', '#ffad00', v);
                  return <div key={n} className={`${s.light} ${i === lSel ? s.lightOn : ''}`} style={{ transform: `translateX(${d * 150}px) translateZ(${i === lSel ? 90 : -120}px) scale(${i === lSel ? 1 : 0.62})`, ['--lc' as any]: col, ['--lv' as any]: v }}>
                    <i /><span>{n}</span></div>; })}</div>
              </>}
              {screen === 'seat' && <>
                <div className={s.head}><span>Seat</span><b>{PART_LABEL[part]} · {Math.round(pose[part] * 100)}%</b></div>
                <div className={s.seat}><Seat3D pose={pose} selected={part} tilt={tilt} onSelect={setPart} /><i className={s.scan} /></div>
                <div className={s.parts}>{PARTS.map(p => <button key={p} className={p === part ? s.partOn : ''} onClick={() => setPart(p)}>{PART_LABEL[p]}</button>)}</div>
              </>}
            </div>
            {/* module ring: a carousel of spheres that orbits as you turn */}
            <div className={`${s.ring} ${menu ? s.ringOpen : ''}`} aria-hidden={!menu}>
              {RING.map((r, i) => { let d = i - ring; if (d > 3) d -= 6; if (d < -3) d += 6; const a = d * (Math.PI * 2 / RING.length);
                return <button key={r.id} className={`${s.ringItem} ${d === 0 ? s.ringOn : ''}`} onClick={() => { setRing(i); if (r.id === 'crew') { setCrew(true); setMenu(false); } else go(r.id); }}
                  style={{ transform: `translateX(${Math.sin(a) * 170}px) translateY(${(1 - Math.cos(a)) * -40}px) translateZ(${Math.cos(a) * 160 - 60}px)`, opacity: Math.cos(a) * 0.5 + 0.55 }}>
                  <svg viewBox="0 0 24 24">{ICON[r.id]}</svg><span>{r.label}</span></button>; })}
            </div>
          </div>
        </div>

        {screen === 'home' && mapOn && <HoloMap start={PLANE} nudge={nudge} onExit={() => { setMapOn(false); setZoom(3); setGlobeKey(k => k + 1); }} />}

        {/* Crew: a soft pill in the header. Tap or pull it down and it stretches open; call, and a hologram walks toward you */}
        <div className={`${s.pill} ${pill ? s.pillOpen : ''} ${crew ? s.pillCalled : ''}`}
          onPointerDown={e => { e.stopPropagation(); pillDrag.current = e.clientY; }}
          onPointerMove={e => { if (pillDrag.current != null && e.clientY - pillDrag.current > 30) { setPill(true); pillDrag.current = null; } }}
          onPointerUp={e => { e.stopPropagation(); if (pillDrag.current != null && !crew) setPill(p => !p); pillDrag.current = null; }}>
          <span className={s.pillDot} /><span className={s.pillLabel}>{crew ? 'Crew on the way' : 'Crew'}</span>
          <div className={s.pillBody}>
            <button id="crew-call" onPointerUp={e => { e.stopPropagation(); setCrew(true); setPill(false); }}>Call crew</button>
            <button className={s.pillGhost} onPointerUp={e => { e.stopPropagation(); setPill(false); }}>Not now</button>
          </div>
        </div>
        {crew && <div className={s.crew}>
          <div className={s.crewStage}><CrewHolo /></div>
          <div className={s.crewText}><b>Anna is on her way</b><span>Seat 1A · about 1 min</span>
            <button id="crew-cancel" onClick={() => { setCrew(false); say('Call cancelled'); }}>Cancel</button></div>
        </div>}
        <button id="holo-full" className={s.fullBtn} onClick={toggleFull} aria-label="Full screen"><svg viewBox="0 0 24 24">{full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}</svg></button>
        {flash && <div className={s.flash} key={flash}>{flash}</div>}

        {burst && <div className={`${s.burst} ${burst.toward ? s.toward : s.away}`} key={burst.key}>
          {burst.orbs.map((o, i) => <i key={i} style={{ left: `${o.x0}%`, top: `${o.y0}%`, width: o.s, height: o.s, margin: -o.s / 2, background: `radial-gradient(circle at 35% 30%, #fff8, ${o.c} 45%, ${o.c}00 72%)`, animationDelay: `${o.d}ms`, ['--dx' as any]: `${o.x1 - o.x0}cqw`, ['--dy' as any]: `${o.y1 - o.y0}cqh` }} />)}
        </div>}

        <div className={s.hint}>{menu ? 'Turn to choose · centre to open' : crew ? '' : hint[screen]}</div>
        {touch && !motionOk && <button id="holo-tilt" className={s.tiltBtn} onClick={() => { asked.current = false; askMotion(); }}>Enable 3D tilt</button>}
        <Dial onTurn={onTurn} onPress={onPress} />
      </div>
    </main>
  );
}
