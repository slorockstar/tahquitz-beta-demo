'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import type { Theme, Library, Item } from './HandsetCompact';
import { playCue, type Cue } from './firstHaptics';
import { MIcon, type IconName } from './firstIcons';
import Globe, { POIS } from './firstGlobe';
import { PlusLayer, useSpa, PLUS0, type PlusState } from './firstPlus';
import { WatchBrowse, MusicBrowse, Standby, WakeAlarm, SCENES, useFavs, useScroller } from './firstBrowse';
import { fmtMins } from './firstLibrary';
import { tr, isRtl, MANTRAS, dayIndex, type Lang } from './firstI18n';
import { parse } from './firstCommand';

/* =========================================================
   MERIDIAN FIRST — "Orbit"
   Full-touch 6-bit panel + 6-key round glass dial.
   Drawn at the exact Figma artboard size (1286 × 2590, r76, 1px border)
   and scaled to fit, so every coordinate here == Figma == Qt.
   ========================================================= */
export const BOARD = { w: 1286, h: 2590, r: 76 };
const STAGE = { x: 50, y: 230, w: 1186, h: 1100, r: 56 };
/* The dial is ONE glass donut (rIn→rOut) split into 6 key segments; the hole is touch display. */
const DIAL = { cx: 643, cy: 1960, rIn: 200, rOut: 520, ring: 360, lip: 548, gap: 2.2 };

export type Mode = 'home' | 'watch' | 'listen' | 'seat' | 'light' | 'map';
export const KEYS: { mode: Mode; label: string; icon: IconName }[] = [
  { mode: 'home', label: 'Home', icon: 'home' },
  { mode: 'watch', label: 'Watch', icon: 'watch' },
  { mode: 'listen', label: 'Listen', icon: 'music' },
  { mode: 'seat', label: 'Seat', icon: 'seat' },
  { mode: 'light', label: 'Light', icon: 'readingLight' },
  { mode: 'map', label: 'Map', icon: 'plane' },
];
const segAngle = (i: number) => -90 + i * 60; // centre of segment i (deg, 0 = 3 o'clock)
const keyPos = (i: number) => {
  const a = segAngle(i) * (Math.PI / 180);
  return { x: DIAL.cx + DIAL.ring * Math.cos(a), y: DIAL.cy + DIAL.ring * Math.sin(a) };
};
/** SVG path for donut segment i, in the dial's local box (centre = lip,lip) */
export const segPath = (i: number) => {
  const c = DIAL.lip, r0 = DIAL.rIn, r1 = DIAL.rOut;
  const a0 = (segAngle(i) - 30 + DIAL.gap) * Math.PI / 180, a1 = (segAngle(i) + 30 - DIAL.gap) * Math.PI / 180;
  const pt = (r: number, a: number) => `${(c + r * Math.cos(a)).toFixed(1)} ${(c + r * Math.sin(a)).toFixed(1)}`;
  return `M ${pt(r1, a0)} A ${r1} ${r1} 0 0 1 ${pt(r1, a1)} L ${pt(r0, a1)} A ${r0} ${r0} 0 0 0 ${pt(r0, a0)} Z`;
};
const GAMES: Item[] = [
  { kind: 'Movies', title: 'Sky Chess', sub: 'Game · vs. seat 2K or AI', art: '', hue: 45, duration: 1, chapters: ['Play'] },
  { kind: 'Movies', title: 'Tetra Drift', sub: 'Game · puzzle', art: '', hue: 190, duration: 1, chapters: ['Play'] },
];
const KIDS: Item[] = [
  { kind: 'Movies', title: 'Cloud Pups', sub: 'Kids · 1h 22m · G', art: '', hue: 200, duration: 4920, chapters: ['Start'] },
  { kind: 'Movies', title: 'Captain Comet', sub: 'Kids · 1h 35m · G', art: '', hue: 30, duration: 5700, chapters: ['Start'] },
  { kind: 'TV', title: 'Jungle Choir', sub: 'Kids · S2 · 11 min', art: '', hue: 120, duration: 660, chapters: ['Start'] },
  { kind: 'TV', title: 'Are We There Yet?', sub: 'Kids · live plane tracker', art: '', hue: 280, duration: 1, chapters: ['Play'] },
];
type Seat = { head: number; back: number; legs: number; feet: number };
const SEAT_PRESETS: Record<string, Seat> = {
  Upright: { head: 20, back: 0, legs: 0, feet: 0 },
  Relax: { head: 35, back: 35, legs: 30, feet: 20 },
  Lounge: { head: 50, back: 60, legs: 65, feet: 60 },
  'Lay flat': { head: 50, back: 100, legs: 100, feet: 100 },
};
const fmt = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* 6-bit panel helpers: banding-safe gradients (≤3 stops) + ordered dither overlay */
const NOISE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;

/* Moods: time of day, holidays; the content's own colour always blends in */
export type FirstMood = 'auto' | 'dawn' | 'day' | 'sunset' | 'night' | 'winter' | 'newyear' | 'lunar';
type Fx = 'none' | 'stars' | 'snow' | 'sparkle' | 'lantern';
const MOODS: Record<Exclude<FirstMood, 'auto'>, { b: number; s: number; l: number; fx: Fx }> = {
  dawn: { b: 335, s: 55, l: 22, fx: 'none' },
  day: { b: 195, s: 45, l: 24, fx: 'none' },
  sunset: { b: 20, s: 65, l: 22, fx: 'none' },
  night: { b: 240, s: 50, l: 12, fx: 'stars' },
  winter: { b: 205, s: 40, l: 20, fx: 'snow' },
  newyear: { b: 45, s: 60, l: 16, fx: 'sparkle' },
  lunar: { b: 5, s: 70, l: 18, fx: 'lantern' },
};
export const autoMood = (): Exclude<FirstMood, 'auto'> => {
  const d = new Date(), m = d.getMonth(), day = d.getDate(), h = d.getHours();
  if ((m === 11 && day === 31) || (m === 0 && day === 1)) return 'newyear';
  if (m === 11 && day >= 10 && day <= 26) return 'winter';
  return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'sunset' : 'night';
};

const LS_TOUR = 'meridian.first.tour.v1';
const TOUR: { t: string; b: string; c?: { x: number; y: number; r: number }; rect?: { x: number; y: number; w: number; h: number; r: number }; demo?: 'turn' | 'edge' }[] = [
  { t: 'The glass dial', b: 'Tap any glass key to jump to Home, Watch, Listen, Seat, Light or Map.', c: { x: DIAL.cx, y: DIAL.cy, r: 560 } },
  { t: 'Turn the ring', b: 'Slide your thumb around the glass. Each click is a haptic tick: volume, seat, light, or exploring the map.', c: { x: DIAL.cx, y: DIAL.cy, r: 560 }, demo: 'turn' },
  { t: 'The centre', b: 'Tap to play, pause or select. Press and hold to Swap what\u2019s on your seat screen with the handset.', c: { x: DIAL.cx, y: DIAL.cy, r: 200 } },
  { t: 'Peek', b: 'Rest your thumb on the outer edge of a glass key: its shortcuts fan out (Watch \u2192 movies, TV, games \u00b7 Light \u2192 dim, read, bright). Slide along the edge, lift to choose.', c: { x: DIAL.cx, y: DIAL.cy, r: 560 }, demo: 'edge' },
  { t: 'The screen above', b: 'Swipe for next, double-tap the picture to skip 15 seconds, press and hold for options.', rect: { ...STAGE } },
  { t: 'Sleep mode', b: 'Press and hold the Seat key: seat goes flat, lights off, crew get do-not-disturb. Tap the centre to wake.', c: { x: DIAL.cx, y: DIAL.cy + DIAL.ring, r: 150 } },
  { t: 'Always here', b: 'Back, Home and Call crew live at the top. Tap the seat screen name to Swap. Tap \u24d8 in the corner to see this again.', rect: { x: 40, y: 60, w: 1206, h: 160, r: 80 } },
];

const PLUS_TOUR: typeof TOUR = [
  { t: 'Ask Meridian', b: 'Tap ✦ and type or say what you want: “reading light 25%”, “play James Bond”, “I’m cold”. Chain them with “and”. Every action has Undo.', c: { x: 255, y: 135, r: 70 } },
  { t: 'For you + crew', b: 'The grid opens Wellness, Calm flight, Kids, Watch together, Do not disturb, Arrival kit, Language and Accessibility. Press and hold the bell for a menu of crew requests.', rect: { x: 300, y: 60, w: 946, h: 160, r: 80 } },
];

export default function HandsetFirst({ theme, lib, sim6, dither, sound, haptic, mood = 'auto', plus = false, lang }: {
  theme: Theme; lib: Library; sim6: boolean; dither: boolean; sound: boolean; haptic: boolean; mood?: FirstMood; plus?: boolean; lang?: Lang;
}) {
  const [ps, setPsRaw] = useState<PlusState>(PLUS0);
  const setPs = useCallback((p: Partial<PlusState>) => setPsRaw((s) => ({ ...s, ...p })), []);
  useEffect(() => { if (lang) setPs({ lang }); }, [lang, setPs]);
  const L = plus ? ps.lang : 'en'; const t = useMemo(() => tr(L), [L]); const rtl = plus && isRtl(L);
  const [crane, setCrane] = useState(0);
  const STEPS = plus ? [...TOUR, ...PLUS_TOUR] : TOUR;
  useEffect(() => { if (!plus) return; const id = setInterval(() => setCrane(Date.now()), 3600e3); return () => clearInterval(id); }, [plus]);
  const [mode, setMode] = useState<Mode>('home');
  const [history, setHistory] = useState<Mode[]>([]);
  const [playing, setPlaying] = useState<Item>(lib.Movies[0] ?? lib.Music[0]);
  const [pos, setPos] = useState(2710);
  const [isPlaying, setIsPlaying] = useState(true);
  const [volume, setVolume] = useState(12); // 0..20
  const [volShow, setVolShow] = useState(0);
  const [call, setCall] = useState(false);
  const [light, setLight] = useState(0);
  const [seat, setSeat] = useState<Seat>(SEAT_PRESETS.Upright);
  const [parts, setParts] = useState<(keyof Seat)[]>(['back']);
  const part = parts[0];
  const togglePart = (k: keyof Seat) => { cue('tick'); setParts((p) => (p.includes(k) ? (p.length > 1 ? p.filter((x) => x !== k) : p) : [...p, k])); };
  const [monitor, setMonitor] = useState<'movie' | 'map'>('movie');
  const [poi, setPoi] = useState(-1);
  const [peek, setPeek] = useState<{ key: number; sel: number } | null>(null);
  const peekRef = useRef<{ key: number; start: number; sel: number; n: number } | null>(null);
  const [sleep, setSleep] = useState(false);
  const [tour, setTour] = useState(-1);
  const holeT = useRef<{ t: ReturnType<typeof setTimeout> | null; fired: boolean }>({ t: null, fired: false });
  const [watchCat, setWatchCat] = useState<'Movies' | 'TV' | 'Games'>('Movies');
  const [carousel, setCarousel] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [ambient, setAmbient] = useState(false);
  const [bridge, setBridge] = useState<{ i: number; n: number }>({ i: 0, n: 0 });
  const [ripple, setRipple] = useState<{ a: number; n: number } | null>(null);
  const [comet, setComet] = useState<{ from: number; to: number; n: number } | null>(null);
  const [dragAngle, setDragAngle] = useState<number | null>(null);
  const [seek, setSeek] = useState<{ d: number; n: number } | null>(null);
  const [toast, setToast] = useState<{ t: string; n: number } | null>(null);
  const [ringAngle, setRingAngle] = useState(0);
  const [flight, setFlight] = useState(0.46);
  const board = useRef<HTMLDivElement>(null);
  const browseRef = useRef<HTMLDivElement | null>(null); const scrollBrowse = useScroller(browseRef);
  const { favs, toggle: toggleFav } = useFavs();
  const [scene, setScene] = useState<string | null>(null); const [matchArt, setMatchArt] = useState(true);
  const [alarm, setAlarm] = useState(false);
  const [recent, setRecent] = useState<{ watch?: Item; listen?: Item }>({});
  useEffect(() => { setRecent((r) => ({ ...r, [playing.kind === 'Music' ? 'listen' : 'watch']: playing })); }, [playing]);
  const isMusic = playing.kind === 'Music';
  /** only ONE media key is live: the one actually playing */
  const keyLive = (m: Mode) => isPlaying && ((m === 'listen' && isMusic) || (m === 'watch' && !isMusic));
  const left = (s2: number) => { const m2 = Math.max(0, Math.round(s2 / 60)); return m2 >= 60 ? `${Math.floor(m2 / 60)}h ${m2 % 60}m` : `${m2}m`; };
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const quietOn = plus && ps.quiet && (sleep || (mood === 'auto' ? autoMood() : mood) === 'night');
  const cue = useCallback((c: Cue) => playCue(c, { sound: sound && !quietOn, haptic }), [sound, haptic, quietOn]);
  useSpa(plus ? ps.spa : null, sound);
  const hexToHue = (hex: string) => { const h = hex.replace('#', ''); const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round(hh * 60 + 360) % 360; };
  const hue = theme.followArt ? playing.hue : hexToHue(theme.primary);
  const hue2 = theme.followArt ? hue + 50 : hexToHue(theme.secondary);
  const accent = `hsl(${hue} 72% 68%)`;
  const accent2 = `hsl(${hue2} 75% 62%)`;

  // clocks
  useEffect(() => { if (!isPlaying) return; const id = setInterval(() => setPos((p) => (p + 1) % Math.max(1, playing.duration)), 1000); return () => clearInterval(id); }, [isPlaying, playing]);
  useEffect(() => { const id = setInterval(() => setFlight((f) => (f >= 0.98 ? 0.1 : f + 0.0004)), 1000); return () => clearInterval(id); }, []);
  const bumpIdle = useCallback(() => { if (idle.current) clearTimeout(idle.current); idle.current = setTimeout(() => setAmbient(true), 20000); }, []);
  useEffect(() => { bumpIdle(); return () => { if (idle.current) clearTimeout(idle.current); }; }, [bumpIdle]);
  const flash = (t: string) => { setToast({ t, n: Date.now() }); if (plus && ps.speak && typeof speechSynthesis !== 'undefined') { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(t)); } };
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 1800); return () => clearTimeout(id); }, [toast]);
  useEffect(() => { if (!volShow) return; const id = setTimeout(() => setVolShow(0), 1400); return () => clearTimeout(id); }, [volShow]);
  useEffect(() => { try { const q = new URLSearchParams(window.location.search); const pn = q.get('panel'); if (pn) setPs({ panel: pn as PlusState['panel'] }); const md = q.get('mode'); if (md) setMode(md as Mode); if (q.has('standby')) setAmbient(true); if (q.has('capture')) return; if (!localStorage.getItem(LS_TOUR)) { const id = setTimeout(() => setTour(0), 900); return () => clearTimeout(id); } } catch { /* private mode */ } }, [setPs]);

  useEffect(() => { if (!plus || !ps.wake) return; const id = setTimeout(() => { setAlarm(true); cue('call'); setTimeout(() => cue('call'), 2200); }, 12000); return () => clearTimeout(id); }, [plus, ps.wake]); // eslint-disable-line react-hooks/exhaustive-deps
  const podHue = matchArt ? playing.hue : (SCENES.find((x) => x.id === scene)?.hue ?? 40);
  const podOn = plus && (scene !== null || light > 0);

  const keyWash = (m: Mode): string | null => m === 'light' ? (podOn ? `hsl(${podHue} 85% 55%)` : null) : keyLive(m) ? accent : null;
  const keyStatus = (m: Mode): string | null => {
    if (m === 'watch') return keyLive('watch') ? `${left(playing.duration - pos)} left` : null;
    if (m === 'listen') return keyLive('listen') ? 'Now playing' : null;
    if (m === 'light') return light ? `${SCENES.find((x) => x.id === scene)?.label ?? 'Light'} ${light}%` : 'Off';
    if (m === 'seat') { const n = Object.keys(SEAT_PRESETS).find((k2) => JSON.stringify(SEAT_PRESETS[k2]) === JSON.stringify(seat)); return n ?? `Back ${Math.round(seat.back)}%`; }
    if (m === 'map') return `Land ${left((1 - flight) * 10.5 * 3600)}`;
    return null;
  };

  /** returns true if this interaction only woke the screen */
  const wake = () => { bumpIdle(); if (ambient) { setAmbient(false); cue('wake'); if (plus) setCrane(Date.now()); return true; } return false; };

  const go = (m: Mode, viaKey?: number) => {
    if (m === mode) return;
    setHistory((h) => [...h.slice(-8), mode]); setMode(m); setSheet(false); setCarousel(0);
    if (viaKey !== undefined) { setBridge({ i: viaKey, n: Date.now() }); setTimeout(() => cue('bridge'), 260); }
  };
  const back = () => { if (wake()) return; cue('tick'); if (sheet) return setSheet(false); const h = [...history]; const m = h.pop(); if (m) { setHistory(h); setMode(m); } };

  const kidsOn = plus && ps.kids;
  const watchList: Item[] = kidsOn ? KIDS : watchCat === 'Games' ? GAMES : lib[watchCat];
  useEffect(() => { if (kidsOn) setVolume((v) => Math.min(v, 12)); }, [kidsOn]);
  const listenList = lib.Music;
  const carouselList = mode === 'watch' ? watchList : listenList;

  /* ---------- rotary ring: mode-aware ---------- */
  const rotate = (d: 1 | -1) => {
    bumpIdle();
    setRingAngle((a) => a + d * 15);
    if (mode === 'seat') {
      setSeat((s) => { const n = { ...s }; let moved = false; for (const k of parts) { const v = clamp(s[k] + d * 5, 0, 100); if (v !== s[k]) moved = true; n[k] = v; } cue(moved ? 'detent' : 'boundary'); return n; });
    } else if (mode === 'light') {
      setLight((l) => { const v = clamp(l + d * 5, 0, 100); cue(v === l ? 'boundary' : 'detent'); return v; });
    } else if (mode === 'map') {
      setPoi((p) => { const v = clamp(p + d, -1, POIS.length - 1); cue(v === p ? 'boundary' : 'detent'); return v; });
    } else if (plus && (mode === 'watch' || mode === 'listen')) {
      cue(scrollBrowse(d > 0 ? 1 : -1) ? 'detent' : 'boundary');
    } else if ((mode === 'watch' || mode === 'listen') && carouselList.length) {
      setCarousel((c) => { const v = clamp(c + d, 0, carouselList.length - 1); cue(v === c ? 'boundary' : 'detent'); return v; });
    } else {
      setVolume((v) => { const n = clamp(v + d, 0, kidsOn ? 12 : 20); cue(n === v ? 'boundary' : 'detent'); return n; }); setVolShow(Date.now());
    }
  };

  const toLocal = (e: { clientX: number; clientY: number }) => {
    const r = board.current!.getBoundingClientRect(); const k = r.width / BOARD.w;
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  /* Donut gestures:
     - short tap = press that glass segment
     - slide around the ring = rotary (15° detents)
     - rest on the OUTER EDGE (380 ms) = Peek Ring; slide to choose, lift to open
     - hold a segment (650 ms) = long press (Seat → Sleep mode) */
  const ringDrag = useRef<{ a: number; acc: number; travel: number; start: number; edge: boolean; held: boolean; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const angleAt = (p: { x: number; y: number }) => Math.atan2(p.y - DIAL.cy, p.x - DIAL.cx) * (180 / Math.PI);
  const keyAt = (a: number) => ((Math.round((a + 90) / 60) % 6) + 6) % 6;
  const onDonutDown = (e: React.PointerEvent) => {
    const p = toLocal(e); const r = Math.hypot(p.x - DIAL.cx, p.y - DIAL.cy);
    if (r < DIAL.rIn || r > DIAL.lip) return; // hole and outside are not glass
    if (sleep || wake()) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const a = angleAt(p); const edge = r >= DIAL.rOut - 40;
    const st = { a, acc: 0, travel: 0, start: a, edge, held: false, timer: null as ReturnType<typeof setTimeout> | null };
    st.timer = setTimeout(() => {
      const s = ringDrag.current; if (!s || s.travel > 8) return;
      s.held = true; s.timer = null;
      if (s.edge) { cue('hardpress'); const key = keyAt(s.a); const n = peekItems(key).length; const mid = Math.floor(n / 2); peekRef.current = { key, start: s.a, sel: mid, n }; setPeek({ key, sel: mid }); }
      else if (KEYS[keyAt(s.start)].mode === 'seat') enterSleep();
    }, edge ? 380 : 650);
    ringDrag.current = st;
  };
  const onDonutMove = (e: React.PointerEvent) => {
    const r = ringDrag.current; if (!r) return;
    const a = angleAt(toLocal(e)); let d = a - r.a; if (d > 180) d -= 360; if (d < -180) d += 360;
    r.a = a;
    if (r.held) {
      const P = peekRef.current;
      if (r.edge && P) { const dd = ((a - P.start + 540) % 360) - 180; const sel = clamp(Math.floor(P.n / 2) + Math.round(dd / 12), 0, P.n - 1); if (sel !== P.sel) { P.sel = sel; setPeek({ key: P.key, sel }); cue('tick'); } }
      return;
    }
    r.acc += d; r.travel += Math.abs(d);
    if (r.travel > 8) { if (r.timer) { clearTimeout(r.timer); r.timer = null; } setDragAngle(a); }
    while (r.acc >= 15) { r.acc -= 15; rotate(1); }
    while (r.acc <= -15) { r.acc += 15; rotate(-1); }
  };
  const onDonutUp = () => {
    const r = ringDrag.current; ringDrag.current = null; setDragAngle(null);
    if (!r) return;
    if (r.timer) clearTimeout(r.timer);
    if (r.held) { const P = peekRef.current; peekRef.current = null; setPeek(null); if (r.edge && P) { cue('select'); peekItems(P.key)[P.sel]?.run(); } return; }
    if (r.travel > 8) return;
    pressKey(keyAt(r.start));
  };

  const pressKey = (i: number) => {
    cue('select');
    const to = segAngle(i) + 90; // rotation from 12 o'clock
    setRipple({ a: to, n: Date.now() });
    if (activeKey >= 0 && activeKey !== i) {
      let from = segAngle(activeKey) + 90; let d = to - from; if (d > 180) from += 360; if (d < -180) from -= 360; d = to - from;
      setComet({ from, to, n: Date.now() });
    }
    const m = KEYS[i].mode;
    if (m === 'light' && mode === 'light') { setLight((l) => (l ? 0 : 70)); return; }
    go(m, i);
  };
  const pressHole = () => {
    if (sleep) { exitSleep(); return; }
    if (wake()) return;
    cue('select');
    if (plus && (mode === 'watch' || mode === 'listen')) { setIsPlaying((x) => !x); return; }
    if (mode === 'watch' || mode === 'listen') {
      const it = carouselList[carousel]; if (!it) return cue('error');
      if (it.duration <= 1) { flash(`${it.title} · opening on your screen`); return; }
      setPlaying(it); setPos(0); setIsPlaying(true); flash('Playing on your screen'); go('home');
    } else if (mode === 'light') setLight((l) => (l ? 0 : 70));
    else if (mode === 'seat') { setParts((p) => (p.length < 4 ? ['head', 'back', 'legs', 'feet'] : ['back'])); }
    else if (mode === 'map') { setPoi(-1); flash('Following your flight'); }
    else setIsPlaying((x) => !x);
  };
  const toggleCall = () => { if (wake()) return; cue('call'); if (plus && ps.dnd && !call) flash(`${t('dnd')} · ${t('crewCalled')}`); setCall((c) => !c); };
  const sendCrew = (items: string[]) => { if (!items.length) return; cue('call'); setPs({ crew: { items, stage: 0 } }); flash(`${t('crewSend')} · ${items.join(', ')}`); };
  const swap = () => {
    cue('bridge'); setComet({ from: 0, to: 360, n: Date.now() });
    flash(monitor === 'movie' ? 'Swapped · flight map on your seat screen' : `Swapped · ${playing.title} on your seat screen`);
    setMonitor((m) => (m === 'movie' ? 'map' : 'movie'));
  };
  const enterSleep = () => { cue('hardpress'); setSleep(true); setSeat(SEAT_PRESETS['Lay flat']); setLight(0); setIsPlaying(false); setSheet(false); setCall(false); if (plus) setPs({ dnd: true, panel: null }); };
  const exitSleep = () => { cue('wake'); setSleep(false); setSeat(SEAT_PRESETS.Relax); bumpIdle(); flash('Good morning'); if (plus) { setPs({ dnd: false }); setCrane(Date.now()); } };
  const endTour = () => { setTour(-1); try { localStorage.setItem(LS_TOUR, '1'); } catch { /* private mode */ } };

  /* ---------- Ask Meridian: run parsed phrases, keep a snapshot for Undo ---------- */
  const ask = (text: string) => {
    const snap = { light, volume, seat, playing, pos, isPlaying, mode, ps: { ...ps } };
    const all = [...lib.Movies, ...lib.TV, ...lib.Music, ...KIDS]; const crewItems: string[] = [];
    const lines = parse(text).map((i): string => {
      switch (i.k) {
        case 'light': setLight(i.v); return i.v ? `Reading light ${i.v}%` : 'Reading light off';
        case 'volume': { const v = i.v === 'mute' ? 0 : i.v === 'up' ? volume + 3 : i.v === 'down' ? volume - 3 : i.v; const n = clamp(v, 0, kidsOn ? 12 : 20); setVolume(n); setVolShow(Date.now()); return i.v === 'mute' ? 'Muted' : `Volume ${n}`; }
        case 'play': {
          const q = i.q.replace(/^(the |a |some )/, '');
          if (/relax|calm|chill|something/.test(q)) { const it = lib.Music[0]; if (it) { setPlaying(it); setPos(0); setIsPlaying(true); } go('home', 0); return `Playing ${it?.title ?? 'music'} · relaxing`; }
          const hit = all.find((x) => x.title.toLowerCase().includes(q) || x.sub.toLowerCase().includes(q));
          const it = hit ?? lib.Movies[0];
          if (it) { setPlaying(it); setPos(0); setIsPlaying(true); go('home', 0); }
          return hit ? `Playing ${it.title}` : `No “${i.q}” on this flight · closest match: ${it?.title}`;
        }
        case 'pause': setIsPlaying(false); return 'Paused';
        case 'resume': setIsPlaying(true); return 'Playing';
        case 'next': case 'prev': { const L2 = [...lib.Movies, ...lib.TV]; const k = L2.findIndex((x) => x.title === playing.title); const n = L2[(k + (i.k === 'next' ? 1 : -1) + L2.length) % L2.length]; if (n) { setPlaying(n); setPos(0); } return `${i.k === 'next' ? 'Next' : 'Previous'}: ${n?.title}`; }
        case 'skip': setPos((x) => clamp(x + i.s, 0, playing.duration - 1)); return `${i.s > 0 ? 'Forward' : 'Back'} ${Math.abs(i.s)} s`;
        case 'seat': setSeat(SEAT_PRESETS[i.preset]); return `Seat · ${i.preset}`;
        case 'sleep': enterSleep(); return 'Sleep mode · flat, dark, do not disturb';
        case 'mode': go(i.m, KEYS.findIndex((k) => k.mode === i.m)); return `Opened ${t(KEYS.find((k) => k.mode === i.m)!.label)}`;
        case 'crew': if (i.items[0] === 'Call') { setCall(true); return t('crewCalled'); } crewItems.push(...i.items); return `Crew: ${i.items.join(' + ')}`;
        case 'wake': return `I’ll wake you ${i.what} · gentle light + seat rise`;
        case 'calm': setPs({ panel: 'calm' }); return 'Calm flight · breathe with the ring';
        case 'spa': setPs({ spa: i.s }); return `${i.s} playing softly`;
        case 'kids': setPs({ kids: i.on }); return `${t('kids')} · ${i.on ? t('on') : t('off')}`;
        case 'lang': setPs({ lang: i.l }); return `Language · ${i.l.toUpperCase()}`;
        case 'dnd': setPs({ dnd: i.on }); return `${t('dnd')} · ${i.on ? t('on') : t('off')}`;
        case 'quiet': setPs({ quiet: i.on }); return 'Smart quiet hours on';
        case 'arrival': setPs({ panel: 'arrival' }); return 'Arrival kit · LHR T2';
        case 'landing': setPs({ nudge: true, panel: null }); return 'London 6 °C, light rain · jacket reminder set';
        case 'eta': return `${eta} to London`;
        case 'swap': swap(); return 'Swapped screens';
        case 'together': setPs({ together: true }); return 'Watching together with seat 2K';
        case 'a11y': setPs({ [i.what]: true } as Partial<PlusState>); return `${t(i.what)} · ${t('on')}`;
        case 'daily': setPs({ panel: 'daily' }); return 'Today’s card + mantra';
        case 'tour': setTour(0); setPs({ panel: null }); return 'Showing the walkthrough';
        case 'subs': flash(`Subtitles · ${i.l}`); return `Subtitles · ${i.l[0].toUpperCase() + i.l.slice(1)}`;
        default: return `Not sure about “${i.q}” · try “dim the lights”`;
      }
    });
    if (crewItems.length) sendCrew(crewItems);
    const undo = () => { setLight(snap.light); setVolume(snap.volume); setSeat(snap.seat); setPlaying(snap.playing); setPos(snap.pos); setIsPlaying(snap.isPlaying); setMode(snap.mode); setPsRaw({ ...snap.ps, panel: 'ask' }); setSleep(false); };
    return { lines, undo };
  };

  /* Peek shortcuts: specific to each glass key. "Open <key>" sits in the middle. */
  type PeekItem = { label: string; sub?: string; art?: string; hueX?: number; icon?: IconName; off?: boolean; big?: string; run: () => void };
  const peekItems = (k: number): PeekItem[] => {
    const m = KEYS[k].mode;
    const open: PeekItem = { label: `Open ${KEYS[k].label}`, icon: KEYS[k].icon, run: () => go(m, k) };
    const play = (it: Item) => () => { setPlaying(it); setPos(0); setIsPlaying(true); flash(`Playing ${it.title}`); go('home', 0); };
    const art = (it: Item | undefined, sub: string): PeekItem[] => (it ? [{ label: it.title, sub, art: it.art, hueX: it.hue, run: play(it) }] : []);
    let L: PeekItem[] = [], R: PeekItem[] = [];
    if (m === 'home') {
      L = [{ label: 'Back 15 s', icon: 'rewind', run: () => setPos((x) => clamp(x - 15, 0, playing.duration)) }, { label: isPlaying ? 'Pause' : 'Resume', icon: isPlaying ? 'pause' : 'play', run: () => setIsPlaying((x) => !x) }];
      R = [...art(upNext[0], 'Up next'), ...art(upNext[1], 'Up next')];
    } else if (m === 'watch') {
      const cat = (c: 'Movies' | 'TV' | 'Games', icon: IconName): PeekItem => ({ label: c, icon, run: () => { setWatchCat(c); if (mode === 'watch') setCarousel(0); else go('watch', k); } });
      L = [{ label: 'Continue', sub: playing.title, art: playing.art, hueX: playing.hue, run: () => go('home', 0) }, cat('Movies', 'watch')];
      R = [cat('TV', 'watch'), cat('Games', 'games')];
    } else if (m === 'listen') {
      L = [...art(lib.Music[0], lib.Music[0]?.sub ?? ''), ...art(lib.Music[1], lib.Music[1]?.sub ?? '')];
      R = [...art(lib.Music[2], lib.Music[2]?.sub ?? ''), { label: 'Shuffle', icon: 'music', run: () => { const it = lib.Music[Math.floor(Math.random() * lib.Music.length)]; if (it) play(it)(); } }];
    } else if (m === 'seat') {
      const pre = (n: string): PeekItem => ({ label: n, icon: 'seat', run: () => { setSeat(SEAT_PRESETS[n]); flash(n); } });
      L = [pre('Upright'), pre('Relax')];
      R = [pre('Lounge'), pre('Lay flat'), { label: 'Sleep', sub: 'Flat · dark · DND', icon: 'bell', run: enterSleep }];
    } else if (m === 'light') {
      const lv = (n: string, v: number): PeekItem => ({ label: n, big: v ? `${v}%` : undefined, icon: 'readingLight', off: !v, run: () => { setLight(v); flash(`Reading light · ${n}`); } });
      L = [lv('Off', 0), lv('Dim', 25)];
      R = [lv('Read', 70), lv('Bright', 100)];
    } else {
      const ni = nextPoi ? POIS.indexOf(nextPoi) : -1;
      L = [{ label: 'Follow plane', icon: 'plane', run: () => { setPoi(-1); go('map', k); } }, { label: 'Time to London', big: eta, run: () => { setPoi(-1); go('map', k); } }];
      R = [...(ni >= 0 ? [{ label: 'Next sight', sub: POIS[ni].name, icon: 'map' as IconName, run: () => { setPoi(ni); go('map', k); } }] : []),
        { label: monitor === 'movie' ? 'Map on seat screen' : 'Movie on seat screen', icon: 'watch', run: swap }];
    }
    return [...L, open, ...R];
  };

  /* ---------- stage gestures: swipe · double-tap seek · hard press ---------- */
  const g = useRef<{ x: number; y: number; t: number; hp: ReturnType<typeof setTimeout> | null; fired: boolean } | null>(null);
  const lastTap = useRef(0);
  const onStageDown = (e: React.PointerEvent) => {
    if (wake()) { g.current = null; return; }
    const p = toLocal(e);
    g.current = { ...p, t: Date.now(), fired: false, hp: setTimeout(() => { if (g.current) { g.current.fired = true; cue('hardpress'); setSheet(true); } }, 550) };
  };
  const onStageUp = (e: React.PointerEvent) => {
    const s = g.current; if (!s) return; if (s.hp) clearTimeout(s.hp); g.current = null;
    if (s.fired) return;
    const p = toLocal(e); const dx = p.x - s.x, dy = p.y - s.y;
    if (Math.abs(dx) > 110 && Math.abs(dx) > Math.abs(dy)) {
      const d = dx < 0 ? 1 : -1;
      if (mode === 'watch' || mode === 'listen') { setCarousel((c) => clamp(c + d, 0, carouselList.length - 1)); cue('detent'); }
      else if (mode === 'home') { const all = [...lib.Movies, ...lib.TV]; const i = all.findIndex((x) => x.title === playing.title); const n = all[(i + d + all.length) % all.length]; if (n) { setPlaying(n); setPos(0); cue('detent'); flash(d > 0 ? 'Next' : 'Previous'); } }
      else if (mode === 'seat') { const keys = Object.keys(SEAT_PRESETS); const cur = keys.findIndex((k) => JSON.stringify(SEAT_PRESETS[k]) === JSON.stringify(seat)); const nk = keys[clamp((cur < 0 ? 0 : cur) + d, 0, keys.length - 1)]; setSeat(SEAT_PRESETS[nk]); cue('detent'); flash(nk); }
      return;
    }
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20 && mode === 'home' && p.y < STAGE.y + 640) {
      const now = Date.now();
      if (now - lastTap.current < 320) {
        const d = p.x < BOARD.w / 2 ? -1 : 1; setPos((x) => clamp(x + d * 15, 0, playing.duration - 1)); setSeek({ d, n: now }); cue('detent'); lastTap.current = 0;
      } else lastTap.current = now;
    }
  };

  const pct = playing.duration > 1 ? pos / playing.duration : 0;
  const upNext = useMemo(() => [...lib.Movies, ...lib.TV, ...lib.Music].filter((x) => x.title !== playing.title).slice(0, 3), [lib, playing]);
  const clock = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const ringPct = mode === 'seat' ? seat[part] / 100 : mode === 'light' ? light / 100 : mode === 'map' ? (poi + 1) / POIS.length : volume / 20;
  const eta = fmt(Math.round((1 - flight) * 10.5 * 3600));
  const nextPoi = POIS.find((p) => p.t > flight);
  const M = MOODS[mood === 'auto' ? autoMood() : mood];
  const activeKey = KEYS.findIndex((k) => k.mode === mode);

  /* ---------- seat silhouette geometry ---------- */
  const seatSvg = () => {
    const hip = { x: 540, y: 430 }, pan = 260;
    const ba = (10 + seat.back * 0.8) * (Math.PI / 180); // from vertical, leaning back (left)
    const backEnd = { x: hip.x - 330 * Math.sin(ba), y: hip.y - 330 * Math.cos(ba) };
    const ha = ba + (seat.head - 30) * 0.004;
    const headEnd = { x: backEnd.x - 100 * Math.sin(ha), y: backEnd.y - 100 * Math.cos(ha) };
    const knee = { x: hip.x + pan, y: hip.y };
    const la = (seat.legs * 0.9) * (Math.PI / 180); // from straight down → forward
    const legEnd = { x: knee.x + 190 * Math.sin(la), y: knee.y + 190 * Math.cos(la) };
    const footEnd = { x: legEnd.x + (40 + seat.feet * 1.3) * Math.sin(la), y: legEnd.y + (40 + seat.feet * 1.3) * Math.cos(la) };
    const seg = (k: keyof Seat | 'pan', a: { x: number; y: number }, b: { x: number; y: number }, w: number) => {
      const on = k !== 'pan' && parts.includes(k);
      const tr = { type: 'spring' as const, stiffness: 120, damping: 18 };
      return (
        <g key={k} style={{ cursor: k === 'pan' ? 'default' : 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => { if (k !== 'pan') togglePart(k); }}>
          <motion.line initial={false} animate={{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }} transition={tr}
            stroke={on ? accent : 'rgba(255,255,255,.5)'} strokeWidth={w} strokeLinecap="round" style={{ filter: on ? `drop-shadow(0 0 18px ${accent})` : 'none', transition: 'stroke .3s' }} />
          {/* generous invisible touch target */}
          {k !== 'pan' && <motion.line initial={false} animate={{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }} transition={tr} stroke="transparent" strokeWidth={130} strokeLinecap="round" />}
        </g>
      );
    };
    return (
      <svg viewBox="0 -80 1186 800" className="w-full" style={{ height: 500 }}>
        <line x1="80" y1="700" x2="1106" y2="700" stroke="rgba(255,255,255,.12)" strokeWidth="4" strokeDasharray="8 14" />
        <line x1={hip.x + 130} y1={hip.y + 30} x2={hip.x + 130} y2="700" stroke="rgba(255,255,255,.18)" strokeWidth="18" strokeLinecap="round" />
        {seg('pan', hip, knee, 70)}
        {seg('back', hip, backEnd, 64)}
        {seg('head', backEnd, headEnd, 70)}
        {seg('legs', knee, legEnd, 56)}
        {seg('feet', legEnd, footEnd, 44)}
      </svg>
    );
  };

  return (
    <MotionConfig reducedMotion={plus && ps.motion ? 'always' : 'never'}>
    <div ref={board} className={`relative select-none touch-none overflow-hidden text-white${plus ? ' first-big' : ''}${plus && ps.large ? ' first-larger' : ''}`}
      style={{ width: BOARD.w, height: BOARD.h, borderRadius: BOARD.r, border: '1px solid rgba(255,255,255,.22)', background: '#030305', fontFamily: theme.font,
        filter: [sim6 ? 'url(#p6bit)' : '', plus && ps.contrast ? 'contrast(1.3) saturate(1.15)' : '', quietOn ? 'brightness(.8)' : ''].filter(Boolean).join(' ') || undefined, transition: 'filter 1.2s' }}>
      {/* 6-bit posterize filter: 64 levels per channel */}
      <svg width="0" height="0" className="absolute">
        <filter id="p6bit" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%"><feComponentTransfer>
          {(['R', 'G', 'B'] as const).map((c) => React.createElement(`feFunc${c}`, { key: c, type: 'discrete', tableValues: Array.from({ length: 64 }, (_, i) => (i / 63).toFixed(3)).join(' ') }))}
        </feComponentTransfer></filter>
      </svg>

      {/* ambient backdrop: content colour + mood colour, ≤3-stop gradients (banding-safe on 6-bit) */}
      <motion.div className="absolute inset-0" animate={{ opacity: ambient || sleep ? 0.35 : 1 }} transition={{ duration: 1.2 }}
        style={{ background: `radial-gradient(1100px 900px at 20% 8%, hsl(${hue} ${M.s}% ${M.l}%), transparent 70%), radial-gradient(1000px 1000px at 90% 75%, hsl(${theme.followArt ? M.b : hue2} ${M.s}% ${Math.max(8, M.l - 4)}%), transparent 70%)`, transition: 'background 1.5s' }} />
      <MoodFx fx={M.fx} />

      {/* ---------- SOFT STRIP ---------- */}
      <motion.div className="absolute flex items-center justify-between" style={{ left: 60, right: 60, top: 70, height: 130 }} animate={{ opacity: ambient ? 0.25 : 1 }}>
        <SoftBtn id="first-back" onPress={back} label="Back" disabled={!history.length && !sheet}><MIcon name="back" size={56} /></SoftBtn>
        <div className="text-center leading-tight">
          <p className="text-[46px] font-semibold tabular-nums">{clock}</p>
          <button id="first-monitor" onPointerDown={(e) => e.stopPropagation()} onClick={() => { if (!wake()) swap(); }}
            className="mt-1 px-5 py-1 rounded-full text-[22px] tracking-[.12em] uppercase border border-white/15 bg-white/5 truncate" style={{ maxWidth: plus ? 400 : 520 }}>
            <span className="text-white/45">{plus ? t('seatScreen') : 'Seat screen'} · </span><span>{monitor === 'movie' ? (plus && isMusic ? (recent.watch?.title ?? 'Flight map') : playing.title) : 'Flight map'}</span><span className="ml-2" style={{ color: accent }}>⇄</span>
          </button>
        </div>
        <div className="flex gap-5">
          {plus ? (<>
            <SoftBtn id="first-plus-ask" onPress={() => { if (wake()) return; cue('tick'); setPs({ panel: ps.panel === 'ask' ? null : 'ask' }); }} label={t('ask')} active={ps.panel === 'ask'} accent={accent}><MIcon name="sparkle" size={58} /></SoftBtn>
            <SoftBtn id="first-plus-hub" onPress={() => { if (wake()) return; cue('tick'); setPs({ panel: ps.panel === 'hub' ? null : 'hub' }); }} label={t('hub')} active={ps.panel === 'hub'} accent={accent}><MIcon name="grid" size={54} /></SoftBtn>
          </>) : <SoftBtn id="first-home" onPress={() => { if (wake()) return; cue('tick'); go('home'); }} label="Home"><MIcon name="home" size={52} /></SoftBtn>}
          <SoftBtn id="first-call" onPress={toggleCall} onHold={plus ? () => { if (wake()) return; cue('hardpress'); setPs({ panel: 'crew' }); } : undefined} label="Call" active={call} accent={accent}>
            <MIcon name="bell" size={52} />
          </SoftBtn>
        </div>
      </motion.div>

      {/* ---------- STAGE ---------- */}
      <div id="first-stage" dir={rtl ? 'rtl' : undefined} className="absolute overflow-hidden" onPointerDown={onStageDown} onPointerUp={onStageUp} onPointerLeave={() => { if (g.current?.hp) clearTimeout(g.current.hp); g.current = null; }}
        style={{ left: STAGE.x, top: STAGE.y, width: STAGE.w, height: STAGE.h, borderRadius: STAGE.r, background: 'rgba(255,255,255,.035)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
        <AnimatePresence mode="wait">
          <motion.div key={ambient ? 'ambient' : mode} className="absolute inset-0" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>
            {ambient ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center opacity-70">
                <Globe width={STAGE.w} height={STAGE.h} flight={flight} hue={hue} spin dim labels={false} />
                <p className="absolute bottom-16 text-[40px] text-white/60 tracking-widest">{clock} · tap to wake</p>
              </div>
            ) : mode === 'home' ? (
              <div className="absolute inset-0">
                <div className="relative h-[480px]">
                  {/* second screen: show what the seat screen ISN'T showing */}
                  <AnimatePresence mode="wait">
                    <motion.div key={monitor} className="absolute inset-0" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.4 }}>
                      {monitor === 'movie' ? (
                        <>
                          {plus && isMusic ? <img src={playing.art} alt="" className="absolute right-12 top-10 rounded-[36px] object-cover" style={{ width: 400, height: 400, boxShadow: '0 30px 60px rgba(0,0,0,.6)' }} /> : <div className="absolute right-0 top-0"><Globe width={680} height={480} flight={flight} hue={hue} labels={false} /></div>}
                          <div className="absolute left-14 top-28">
                            <p className="text-[22px] uppercase tracking-[.2em] text-white/45">Time to London</p>
                            <p className="text-[72px] font-semibold tabular-nums leading-tight">{eta}</p>
                            {nextPoi && <p className="text-[28px] text-white/60 mt-3 max-w-[460px]">Next: <b className="text-white">{nextPoi.name}</b> · {nextPoi.side.toLowerCase()} window</p>}
                          </div>
                        </>
                      ) : playing.art ? <img src={playing.art} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ maskImage: 'linear-gradient(black 55%, transparent)' }} />
                        : <div className="absolute inset-0" style={{ background: `linear-gradient(160deg, hsl(${playing.hue} 50% 30%), transparent)` }} />}
                    </motion.div>
                  </AnimatePresence>
                  <AnimatePresence>{seek && (
                    <motion.div key={seek.n} className="absolute top-0 bottom-0 flex items-center justify-center" style={{ [seek.d < 0 ? 'left' : 'right']: 0, width: '45%', background: `radial-gradient(circle at ${seek.d < 0 ? '0%' : '100%'} 50%, rgba(255,255,255,.22), transparent 70%)` } as React.CSSProperties}
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
                      <span className="flex items-center gap-4 text-[56px] font-semibold">{seek.d < 0 ? <><MIcon name="rewind" size={72} />15</> : <>15<MIcon name="forward" size={72} /></>}</span>
                    </motion.div>)}</AnimatePresence>
                  <p className="absolute left-14 top-10 text-[28px] tracking-[.25em] uppercase" style={{ color: accent }}>{monitor === 'movie' && !(plus && isMusic) ? 'On your seat screen' : 'Playing here'} · {playing.kind}</p>
                </div>
                <div className="absolute left-14 right-14" style={{ top: 380 }}>
                  <p className="text-[72px] font-semibold leading-none truncate">{playing.title}</p>
                  <p className="text-[34px] text-white/60 mt-3 truncate">{playing.sub}</p>
                  <div className="mt-7 h-[12px] rounded-full bg-white/12 overflow-hidden relative">
                    <motion.div className="absolute inset-y-0 left-0 rounded-full" animate={{ width: `${pct * 100}%` }} transition={{ ease: 'linear', duration: 1 }} style={{ background: `linear-gradient(90deg, ${accent}, ${accent2})` }} />
                  </div>
                  <div className="flex justify-between text-[28px] text-white/55 tabular-nums mt-2"><span>{fmt(pos)}</span><span>-{fmt(Math.max(0, playing.duration - pos))}</span></div>
                  <div className="flex justify-center gap-10 mt-2">
                    <SoftBtn id="first-rw" size={120} label="Rewind 15s" onPress={() => { cue('tick'); setPos((x) => clamp(x - 15, 0, playing.duration)); setSeek({ d: -1, n: Date.now() }); }}><MIcon name="rewind" size={60} /></SoftBtn>
                    <SoftBtn id="first-pp" size={120} label="Play / pause" onPress={() => { cue('select'); setIsPlaying((x) => !x); }}><MIcon name={isPlaying ? 'pause' : 'play'} size={60} /></SoftBtn>
                    <SoftBtn id="first-ff" size={120} label="Forward 15s" onPress={() => { cue('tick'); setPos((x) => clamp(x + 15, 0, playing.duration - 1)); setSeek({ d: 1, n: Date.now() }); }}><MIcon name="forward" size={60} /></SoftBtn>
                  </div>
                </div>
                <div className="absolute left-14 right-14 bottom-10">
                  <p className="text-[24px] tracking-[.25em] uppercase text-white/45 mb-3">Up next</p>
                  <div className="flex gap-6">
                    {upNext.slice(0, plus ? 2 : 3).map((it) => (
                      <button key={it.title} onPointerDown={(e) => e.stopPropagation()} onClick={() => { cue('select'); setPlaying(it); setPos(0); setIsPlaying(true); flash('Playing on your screen'); }}
                        className="flex-1 rounded-[28px] overflow-hidden text-left bg-white/5 border border-white/10">
                        <div className="h-[84px]" style={{ background: it.art ? `url(${it.art}) center/cover` : `hsl(${it.hue} 40% 25%)` }} />
                        <p className="text-[26px] font-medium px-4 pt-2 truncate">{it.title}</p>
                        <p className="text-[20px] text-white/50 px-4 pb-3 truncate">{it.sub}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : plus && mode === 'watch' ? (
              <WatchBrowse accent={accent} cue={cue} flash={flash} playingTitle={playing.title} kidsOnly={kidsOn} favs={favs} toggleFav={toggleFav} scrollRef={browseRef}
                onPlay={(f) => { cue('select'); setPlaying({ kind: f.kind, title: f.title, sub: `${f.genre} · ${fmtMins(f.mins)} · ${f.rating}`, art: f.art, hue: f.hue, duration: f.mins * 60, chapters: [] }); setPos(0); setIsPlaying(true); flash(`${f.title} · on your seat screen`); go('home'); }} />
            ) : plus && mode === 'listen' ? (
              <MusicBrowse accent={accent} cue={cue} flash={flash} nowTitle={playing.title} favs={favs} toggleFav={toggleFav} scrollRef={browseRef}
                onPlay={(a, tk) => { cue('select'); setPlaying({ kind: 'Music', title: tk.title, sub: `${a.artist} · ${a.title}`, art: a.art, hue: a.hue, duration: tk.secs, chapters: [] }); setPos(0); setIsPlaying(true); flash(`Playing ${tk.title}`); }} />
            ) : mode === 'watch' || mode === 'listen' ? (
              <div className="absolute inset-0">
                {mode === 'watch' && (
                  <div className="absolute top-10 left-0 right-0 flex justify-center gap-4 z-10">
                    {(['Movies', 'TV', 'Games'] as const).map((c) => (
                      <button key={c} onPointerDown={(e) => e.stopPropagation()} onClick={() => { cue('tick'); setWatchCat(c); setCarousel(0); }}
                        className="px-9 py-4 rounded-full text-[30px]" style={{ background: watchCat === c ? '#fff' : 'rgba(255,255,255,.08)', color: watchCat === c ? '#000' : 'rgba(255,255,255,.75)' }}>{c}</button>
                    ))}
                  </div>
                )}
                <div className="absolute inset-x-0" style={{ top: mode === 'watch' ? 150 : 90, height: 700 }}>
                  {carouselList.map((it, i) => {
                    const off = i - carousel; if (Math.abs(off) > 2) return null;
                    const w = mode === 'watch' ? 480 : 620, h = mode === 'watch' ? 680 : 620;
                    return (
                      <motion.div key={it.title + i} className="absolute rounded-[40px] overflow-hidden" initial={false}
                        animate={{ x: STAGE.w / 2 - w / 2 + off * (w * 0.78), scale: off === 0 ? 1 : 0.78, opacity: off === 0 ? 1 : 0.4, zIndex: 10 - Math.abs(off) }}
                        transition={{ type: 'spring', stiffness: 160, damping: 22 }}
                        style={{ width: w, height: h, top: 0, background: it.art ? `url(${it.art}) center/cover` : `linear-gradient(160deg, hsl(${it.hue} 60% 40%), hsl(${it.hue + 40} 50% 15%))`, boxShadow: off === 0 ? `0 40px 80px rgba(0,0,0,.6), 0 0 0 2px ${accent}` : 'none' }}>
                        {!it.art && <span className="absolute inset-0 flex items-center justify-center text-white/80"><MIcon name={it.sub.startsWith('Game') ? 'games' : 'music'} size={180} w={1.2} /></span>}
                      </motion.div>
                    );
                  })}
                </div>
                <div className="absolute inset-x-14 text-center" style={{ bottom: 70 }}>
                  <p className="text-[64px] font-semibold truncate">{carouselList[carousel]?.title ?? 'Nothing here yet'}</p>
                  <p className="text-[34px] text-white/55 truncate">{carouselList[carousel]?.sub}</p>
                  <p className="text-[24px] text-white/35 mt-4 tracking-widest uppercase">{plus ? 'Turn the ring · tap the centre to play' : 'Turn the glass ring or swipe · tap the centre to play'}</p>
                </div>
              </div>
            ) : mode === 'seat' ? (
              <div className="absolute inset-0 px-14 pt-10">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[26px] tracking-[.25em] uppercase" style={{ color: accent }}>Seat · {parts.length === 4 ? 'All' : parts.join(' + ')}</p>
                    <p className="text-[22px] text-white/45 mt-1 first-hide">Tap parts to combine · turn the ring to move them together</p>
                  </div>
                </div>
                <div className="-mx-14">{seatSvg()}</div>
                <div className="flex gap-4">
                  {(['head', 'back', 'legs', 'feet'] as (keyof Seat)[]).map((k) => (
                    <button key={k} onPointerDown={(e) => e.stopPropagation()} onClick={() => togglePart(k)}
                      className="flex-1 py-5 rounded-[28px] border flex flex-col items-center leading-tight transition-colors" style={{ borderColor: parts.includes(k) ? accent : 'rgba(255,255,255,.12)', background: parts.includes(k) ? 'rgba(255,255,255,.1)' : 'transparent' }}>
                      <span className="text-[28px] capitalize">{k}</span>
                      <span className="text-[30px] font-semibold tabular-nums" style={{ color: parts.includes(k) ? accent : 'rgba(255,255,255,.55)' }}>{Math.round(seat[k])}%</span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-4 mt-5">
                  {Object.keys(SEAT_PRESETS).map((k) => (
                    <button key={k} onPointerDown={(e) => e.stopPropagation()} onClick={() => { cue('select'); setSeat(SEAT_PRESETS[k]); flash(k); }}
                      className="flex-1 py-6 rounded-[28px] text-[28px] bg-white/6 border border-white/10">{k}</button>
                  ))}
                  <button id="first-sleep" onPointerDown={(e) => e.stopPropagation()} onClick={enterSleep}
                    className="flex-1 py-6 rounded-[28px] text-[28px] border" style={{ borderColor: accent, color: accent }}>Sleep</button>
                </div>
              </div>
            ) : plus && mode === 'light' ? (
              <div className="absolute inset-0 px-12 pt-10" onPointerDown={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                  <div><p className="text-[28px] uppercase tracking-[.22em]" style={{ color: `hsl(${podHue} 80% 70%)` }}>Pod lighting</p><p className="text-[80px] font-semibold tabular-nums leading-tight">{light}%</p></div>
                  <button onClick={() => { cue('tick'); setMatchArt((x) => !x); }} className="flex items-center gap-5 px-8 py-5 rounded-full text-[30px] border" style={{ borderColor: matchArt ? accent : 'rgba(255,255,255,.15)' }}>
                    <span className="w-[26px] h-[26px] rounded-full" style={{ background: matchArt ? `hsl(${playing.hue} 80% 60%)` : 'rgba(255,255,255,.2)', boxShadow: matchArt ? `0 0 20px hsl(${playing.hue} 80% 60%)` : 'none' }} />Match what&apos;s playing
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-5 mt-8">
                  {SCENES.map((sc) => { const on = scene === sc.id; return (
                    <button key={sc.id} onClick={() => { cue('select'); setScene(on ? null : sc.id); setLight(on ? 0 : sc.level); if (!on) setMatchArt(false); }}
                      className="rounded-[32px] h-[230px] p-7 flex flex-col justify-end text-left border" style={{ borderColor: on ? `hsl(${sc.hue} 80% 65%)` : 'rgba(255,255,255,.1)', background: `radial-gradient(circle at 30% 20%, hsl(${sc.hue} 75% 50% / ${on ? 0.6 : 0.3}), transparent 75%), rgba(255,255,255,.03)` }}>
                      <span className="text-[40px] font-semibold">{sc.label}</span><span className="text-[26px] text-white/55">{sc.level}%</span>
                    </button>); })}
                </div>
                <div className="flex gap-4 mt-6">
                  {[['Off', 0], ['Dim', 25], ['Read', 70], ['Bright', 100]].map(([l, v]) => (
                    <button key={l} onClick={() => { cue('select'); setLight(v as number); if (!v) setScene(null); }} className="flex-1 py-6 rounded-[28px] text-[32px] border" style={{ borderColor: light === v ? accent : 'rgba(255,255,255,.12)' }}>{l}</button>
                  ))}
                </div>
              </div>
            ) : mode === 'light' ? (
              <div className="absolute inset-0 flex flex-col items-center pt-16">
                <p className="text-[28px] tracking-[.25em] uppercase" style={{ color: accent }}>Reading light</p>
                <div className="relative mt-10" style={{ width: 620, height: 620 }}>
                  <motion.div className="absolute inset-0 rounded-full" animate={{ opacity: 0.15 + light / 110, scale: 0.7 + light / 330 }} transition={{ type: 'spring', stiffness: 80, damping: 16 }}
                    style={{ background: `radial-gradient(circle, hsl(${hue} 70% 80%), hsl(${hue} 60% 40% / .35) 45%, transparent 70%)` }} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <MIcon name="readingLight" size={200} color={light ? accent : 'rgba(255,255,255,.5)'} w={1.2} off={!light} />
                    <p className="text-[96px] font-semibold tabular-nums mt-2">{light}%</p>
                  </div>
                </div>
                <div className="flex gap-4 px-14 w-full mt-8">
                  {[['Off', 0], ['Dim', 25], ['Read', 70], ['Bright', 100]].map(([l, v]) => (
                    <button key={l} onPointerDown={(e) => e.stopPropagation()} onClick={() => { cue('select'); setLight(v as number); }}
                      className="flex-1 py-6 rounded-[28px] text-[30px] border" style={{ borderColor: light === v ? accent : 'rgba(255,255,255,.12)' }}>{l}</button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="absolute inset-0">
                <div className="absolute inset-x-0 top-0"><Globe width={STAGE.w} height={780} flight={flight} hue={hue} target={poi >= 0 ? POIS[poi].ll : null} sel={poi} /></div>
                <p className="absolute left-12 top-10 text-[20px] uppercase tracking-[.2em] text-white/35">Map preview · Lufthansa Niceview in product</p>
                <AnimatePresence mode="wait">
                  {poi >= 0 ? (() => {
                    const P = POIS[poi]; const mins = Math.round((P.t - flight) * 10.5 * 60);
                    const when = mins > 0 ? `Look ${P.side.toLowerCase()} in ~${mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`}` : 'Already passed';
                    return (
                      <motion.div key={poi} className="absolute left-10 right-10 bottom-10 rounded-[36px] bg-black/55 backdrop-blur border border-white/10 px-10 py-8"
                        initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.3 }}>
                        <div className="flex justify-between text-[24px] uppercase tracking-[.18em]"><span style={{ color: accent }}>Point of interest · {poi + 1}/{POIS.length}</span><span className="text-white/55">{when}</span></div>
                        <p className="text-[60px] font-semibold mt-2">{P.name}</p>
                        <p className="text-[32px] text-white/65">{P.blurb}</p>
                      </motion.div>
                    );
                  })() : (
                    <motion.div key="tiles" className={`absolute left-10 right-10 bottom-10 grid ${plus ? 'grid-cols-2' : 'grid-cols-3'} gap-4`} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.3 }}>
                      {[['Time to London', eta], ['Altitude', '38,000 ft'], ['Ground speed', '572 mph'], ['Local time LHR', new Date(Date.now() + 8 * 3600e3).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })], ['Outside', '−56 °C'], ['Next', nextPoi ? nextPoi.name : 'London']].filter(([k]) => !plus || ['Time to London', 'Local time LHR', 'Outside', 'Next'].includes(k)).map(([k, v]) => (
                        <div key={k} className="rounded-[28px] bg-black/45 backdrop-blur border border-white/10 px-6 py-5">
                          <p className="text-[22px] uppercase tracking-widest text-white/45">{k}</p>
                          <p className="text-[38px] font-semibold tabular-nums truncate">{v}</p>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {plus && (mode === 'watch' || mode === 'listen') && !ambient && (
          <button id="first-nowbar" onPointerDown={(e) => e.stopPropagation()} onClick={() => { cue('select'); go('home'); }}
            className="absolute left-8 right-8 bottom-8 z-10 flex items-center gap-6 rounded-[32px] p-4 pr-6 border border-white/15 text-left" style={{ background: 'rgba(14,16,22,.94)', backdropFilter: 'blur(20px)', boxShadow: '0 20px 50px rgba(0,0,0,.6)' }}>
            {playing.art ? <img src={playing.art} alt="" className="rounded-[20px] object-cover shrink-0" style={{ width: 110, height: 110 }} /> : <span className="w-[110px] h-[110px] rounded-[20px] shrink-0" style={{ background: `hsl(${playing.hue} 50% 30%)` }} />}
            <span className="flex-1 min-w-0"><span className="block text-[24px] uppercase tracking-[.18em]" style={{ color: accent }}>{isMusic ? 'Now playing' : 'On your seat screen'}</span>
              <span className="block text-[36px] font-semibold truncate">{playing.title}</span><span className="block text-[26px] text-white/55 truncate">{playing.sub}</span></span>
            <span role="button" aria-label="Play / pause" onClick={(e) => { e.stopPropagation(); cue('select'); setIsPlaying((x) => !x); }} className="w-[110px] h-[110px] rounded-full bg-white/10 flex items-center justify-center shrink-0"><MIcon name={isPlaying ? 'pause' : 'play'} size={52} /></span>
            <span className="absolute left-0 right-0 bottom-0 h-[6px] rounded-full overflow-hidden"><span className="block h-full" style={{ width: `${pct * 100}%`, background: accent }} /></span>
          </button>)}

        {/* hard-press options sheet */}
        <AnimatePresence>{sheet && (
          <motion.div className="absolute inset-x-0 bottom-0 rounded-t-[56px] bg-black/80 backdrop-blur-xl border-t border-white/15 px-14 pt-10 pb-14" initial={{ y: 500 }} animate={{ y: 0 }} exit={{ y: 500 }} transition={{ type: 'spring', stiffness: 200, damping: 26 }}
            onPointerDown={(e) => e.stopPropagation()}>
            <div className="w-28 h-2 rounded-full bg-white/30 mx-auto mb-8" />
            <p className="text-[28px] tracking-[.25em] uppercase text-white/50 mb-5">Options · {playing.title}</p>
            {['Subtitles · English', 'Audio · Original', 'Add to favourites', 'Rate this title'].map((o) => (
              <button key={o} onClick={() => { cue('tick'); flash(o); setSheet(false); }} className="w-full text-left text-[40px] py-6 border-b border-white/10">{o}</button>
            ))}
          </motion.div>)}</AnimatePresence>

        <AnimatePresence>{toast && (
          <motion.div key={toast.n} className="absolute left-1/2 -translate-x-1/2 top-8 px-10 py-5 rounded-full bg-black/70 backdrop-blur border border-white/15 text-[32px] whitespace-nowrap"
            initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>{toast.t}</motion.div>)}</AnimatePresence>

        <AnimatePresence>{call && !ambient && (
          <motion.div className="absolute right-8 top-8 flex items-center gap-4 px-8 py-4 rounded-full bg-black/60 backdrop-blur border border-white/15"
            initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
            <span className="relative w-5 h-5"><motion.span className="absolute inset-0 rounded-full" style={{ background: accent }} animate={{ scale: [1, 2.2], opacity: [0.5, 0] }} transition={{ duration: 2.4, repeat: Infinity }} /><span className="absolute inset-0 rounded-full" style={{ background: accent }} /></span>
            <span className="text-[30px]">Crew called · ~1 min</span>
          </motion.div>)}</AnimatePresence>
      </div>

      {/* ---------- LIGHT BRIDGE ---------- */}
      <svg className="absolute inset-0 pointer-events-none" width={BOARD.w} height={BOARD.h}>
        <defs>
          <linearGradient id="bridgeG" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={accent} /><stop offset="1" stopColor={accent2} stopOpacity="0" /></linearGradient>
        </defs>
        {activeKey >= 0 && !ambient && (() => {
          const p = keyPos(activeKey); const top = STAGE.y + STAGE.h;
          const d = `M ${p.x} ${p.y} C ${p.x} ${(p.y + top) / 2}, ${DIAL.cx} ${top + 60}, ${DIAL.cx} ${top}`;
          return (<>
            <path d={d} stroke="url(#bridgeG)" strokeWidth="3" fill="none" opacity=".35" />
            <motion.path key={bridge.n} d={d} stroke="url(#bridgeG)" strokeWidth="10" fill="none" strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 1 }} animate={{ pathLength: 1, opacity: [1, 1, 0] }} transition={{ duration: 0.7, ease: 'easeOut' }}
              style={{ filter: `drop-shadow(0 0 14px ${accent})` }} />
            <motion.rect key={'b' + bridge.n} x={STAGE.x + 200} y={top - 3} width={STAGE.w - 400} height="6" rx="3" fill={accent}
              initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: [0, 0.9, 0], scaleX: [0, 1, 1.2] }} transition={{ duration: 0.9, delay: 0.25 }} style={{ transformOrigin: 'center', filter: `blur(2px)` }} />
          </>);
        })()}
      </svg>

      {/* ---------- DIAL: one glass donut, 6 key segments ---------- */}
      {plus && (<>
        {/* the whole handset is a screen: glow behind the dial follows what's playing / the pod light */}
        <motion.div className="absolute rounded-full pointer-events-none" style={{ left: DIAL.cx - 640, top: DIAL.cy - 640, width: 1280, height: 1280 }}
          animate={{ background: `radial-gradient(circle, hsl(${podOn ? podHue : hue} 70% 45% / ${podOn ? 0.18 + light / 400 : 0.14}), transparent 68%)` }} transition={{ duration: 1.5 }} />
        <AnimatePresence>{podOn && <motion.div key="pod" className="absolute inset-0 pointer-events-none" style={{ borderRadius: BOARD.r }} initial={{ opacity: 0 }} animate={{ opacity: 1, boxShadow: `inset 0 0 ${120 + light}px hsl(${podHue} 85% 55% / ${0.15 + light / 300})` }} exit={{ opacity: 0 }} transition={{ duration: 1.5 }} />}</AnimatePresence>
      </>)}
      <div className="absolute" style={{ left: DIAL.cx - DIAL.lip, top: DIAL.cy - DIAL.lip, width: DIAL.lip * 2, height: DIAL.lip * 2, opacity: sleep ? 0.4 : 1, transition: 'opacity 1.2s' }}>
        <svg id="first-donut" className="absolute inset-0 touch-none" viewBox={`0 0 ${DIAL.lip * 2} ${DIAL.lip * 2}`}
          onPointerDown={onDonutDown} onPointerMove={onDonutMove} onPointerUp={onDonutUp} onPointerCancel={() => { ringDrag.current = null; setDragAngle(null); }}
          onWheel={(e) => { if (!wake()) rotate(e.deltaY < 0 ? 1 : -1); }}>
          <defs>
            <radialGradient id="glassG" cx="40%" cy="30%" r="80%">
              <stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".55" stopColor="#fff" stopOpacity=".05" /><stop offset="1" stopColor="#000" stopOpacity=".3" />
            </radialGradient>
            <linearGradient id="lipG"><stop offset="0" stopColor={accent} /><stop offset="1" stopColor={accent2} /></linearGradient>
            <radialGradient id="poolG"><stop offset="0" stopColor={accent} stopOpacity=".55" /><stop offset="1" stopColor={accent} stopOpacity="0" /></radialGradient>
          </defs>

          {/* outer lip: knurl ticks rotate with your thumb */}
          <circle cx={DIAL.lip} cy={DIAL.lip} r={DIAL.rOut + 14} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="28" />
          <motion.g animate={{ rotate: ringAngle }} transition={{ type: 'spring', stiffness: 260, damping: 20 }} style={{ originX: '50%', originY: '50%' }}>
            <rect width={DIAL.lip * 2} height={DIAL.lip * 2} fill="none" />
            {Array.from({ length: 72 }).map((_, i) => (
              <line key={i} x1={DIAL.lip} y1={DIAL.lip - DIAL.rOut - 4} x2={DIAL.lip} y2={DIAL.lip - DIAL.rOut - (i % 6 ? 16 : 24)}
                stroke={`rgba(255,255,255,${i % 6 ? 0.16 : 0.38})`} strokeWidth={i % 6 ? 2 : 3} transform={`rotate(${i * 5} ${DIAL.lip} ${DIAL.lip})`} />
            ))}
          </motion.g>
          {/* liquid level fills the lip */}
          <g transform={`rotate(-90 ${DIAL.lip} ${DIAL.lip})`}>
            <motion.circle cx={DIAL.lip} cy={DIAL.lip} r={DIAL.rOut + 14} fill="none" stroke="url(#lipG)" strokeWidth="8" strokeLinecap="round"
              initial={false} animate={{ pathLength: ringPct, opacity: ambient ? 0.15 : 0.95 }} transition={{ type: 'spring', stiffness: 90, damping: 9 }}
              style={{ filter: `drop-shadow(0 0 10px ${accent})` }} />
          </g>

          {/* the glass donut: 6 segments */}
          {KEYS.map((k, i) => {
            const on = mode === k.mode && !ambient;
            return (
              <g key={k.mode}>
                <path d={segPath(i)} fill="rgba(255,255,255,.03)" />
                {plus && keyWash(k.mode) && <path d={segPath(i)} fill={`url(#wash${i})`} />}
                {plus && keyWash(k.mode) && <defs><radialGradient id={`wash${i}`} cx={(keyPos(i).x - DIAL.cx + DIAL.lip) / (DIAL.lip * 2)} cy={(keyPos(i).y - DIAL.cy + DIAL.lip) / (DIAL.lip * 2)} r=".32"><stop offset="0" stopColor={keyWash(k.mode)!} stopOpacity=".55" /><stop offset="1" stopColor={keyWash(k.mode)!} stopOpacity="0" /></radialGradient></defs>}
                {/* display under the glass: light pool in the active segment */}
                <motion.path d={segPath(i)} fill="url(#poolG)" initial={false} animate={{ opacity: on || (k.mode === 'light' && light > 0) ? 1 : 0 }} transition={{ duration: 0.45 }} />
                <path d={segPath(i)} fill="url(#glassG)" stroke={on ? accent : 'rgba(255,255,255,.2)'} strokeWidth={on ? 3 : 1.5} style={{ transition: 'stroke .4s' }} />
              </g>
            );
          })}
          {/* inner + outer glass highlights (one continuous piece of glass) */}
          <circle cx={DIAL.lip} cy={DIAL.lip} r={DIAL.rOut - 6} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="2" strokeDasharray={`${Math.PI * DIAL.rOut * 0.35} 9999`} transform={`rotate(200 ${DIAL.lip} ${DIAL.lip})`} />
          <circle cx={DIAL.lip} cy={DIAL.lip} r={DIAL.rIn + 6} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="2" />

          {/* comet: light travels around the ring from the previous key to the new one */}
          {comet && !ambient && (
            <motion.g key={comet.n} initial={{ rotate: comet.from, opacity: 1 }} animate={{ rotate: comet.to, opacity: [1, 1, 0] }} transition={{ duration: 0.6, ease: [0.3, 0.7, 0.2, 1] }} style={{ originX: '50%', originY: '50%' }}>
              <rect width={DIAL.lip * 2} height={DIAL.lip * 2} fill="none" />
              <circle cx={DIAL.lip} cy={DIAL.lip - DIAL.ring} r="34" fill={accent} opacity=".9" style={{ filter: `blur(10px)` }} />
              <circle cx={DIAL.lip} cy={DIAL.lip - DIAL.ring} r="10" fill="#fff" />
            </motion.g>
          )}
          {/* press ripples run both ways around the donut */}
          {ripple && !ambient && [1, -1].map((dir) => (
            <motion.g key={`${ripple.n}${dir}`} initial={{ rotate: ripple.a, opacity: 0.9 }} animate={{ rotate: ripple.a + dir * 170, opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} style={{ originX: '50%', originY: '50%' }}>
              <rect width={DIAL.lip * 2} height={DIAL.lip * 2} fill="none" />
              <circle cx={DIAL.lip} cy={DIAL.lip - DIAL.ring} r="16" fill={accent} style={{ filter: 'blur(6px)' }} />
            </motion.g>
          ))}
          {/* thumb glow while sliding around the ring */}
          {dragAngle !== null && (
            <g transform={`rotate(${dragAngle + 90} ${DIAL.lip} ${DIAL.lip})`}>
              <circle cx={DIAL.lip} cy={DIAL.lip - DIAL.ring} r="90" fill="url(#poolG)" />
            </g>
          )}
        </svg>

        {/* icons + labels drawn by the display, seen through each glass segment */}
        {KEYS.map((k, i) => {
          const p = keyPos(i); const on = mode === k.mode && !ambient; const lightOff = k.mode === 'light' && light === 0;
          return (
            <div key={k.mode} id={`first-key-${k.mode}`} aria-label={k.label} className="absolute flex flex-col items-center pointer-events-none"
              style={{ left: p.x - DIAL.cx + DIAL.lip - 90, top: p.y - DIAL.cy + DIAL.lip - 70, width: 180, opacity: ambient ? 0.4 : 1, transition: 'opacity 1s' }}>
              <motion.span animate={{ scale: on ? 1.08 : 1 }} style={{ color: plus && k.mode === 'light' && podOn ? `hsl(${podHue} 85% 72%)` : on ? '#fff' : 'rgba(255,255,255,.72)', filter: on ? `drop-shadow(0 0 12px ${accent})` : 'none' }}>
                {plus && keyLive(k.mode) && k.mode === 'listen' && playing.art
                  ? <img src={playing.art} alt="" className="rounded-full object-cover" style={{ width: 76, height: 76, boxShadow: `0 0 0 3px ${accent}` }} />
                  : <MIcon name={k.icon} size={plus && keyStatus(k.mode) ? 72 : 84} off={lightOff && mode === 'light'} />}
              </motion.span>
              <span className="mt-1" style={{ color: on ? '#fff' : 'rgba(255,255,255,.5)', fontSize: plus ? (ps.large ? 36 : 31) : 24, fontWeight: plus ? 500 : undefined }}>{plus ? t(k.label) : k.label}</span>
              {plus && keyStatus(k.mode) && <span className="tabular-nums whitespace-nowrap" style={{ fontSize: ps.large ? 30 : 26, color: keyLive(k.mode) ? accent : k.mode === 'light' && podOn ? `hsl(${podHue} 85% 72%)` : 'rgba(255,255,255,.6)' }}>{keyStatus(k.mode)}</span>}
            </div>
          );
        })}

        {/* centre hole: tap = play/select · hold = Swap seat screen ⇄ handset */}
        <motion.button id="first-hole" aria-label="Select / play · hold to swap" whileTap={{ scale: 0.96 }}
          onPointerDown={() => { holeT.current.fired = false; if (holeT.current.t) clearTimeout(holeT.current.t); holeT.current.t = setTimeout(() => { holeT.current.fired = true; holeT.current.t = null; if (!sleep && !wake()) swap(); }, 600); }}
          onPointerUp={() => { if (holeT.current.t) { clearTimeout(holeT.current.t); holeT.current.t = null; } if (!holeT.current.fired) pressHole(); holeT.current.fired = true; }}
          onPointerLeave={() => { if (holeT.current.t) { clearTimeout(holeT.current.t); holeT.current.t = null; } holeT.current.fired = true; }}
          className="absolute rounded-full flex flex-col items-center justify-center overflow-hidden"
          style={{ left: DIAL.lip - DIAL.rIn + 18, top: DIAL.lip - DIAL.rIn + 18, width: (DIAL.rIn - 18) * 2, height: (DIAL.rIn - 18) * 2,
            background: `radial-gradient(circle at 50% 70%, hsl(${hue} 55% 22%), #050507 75%)`, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1), inset 0 10px 30px rgba(0,0,0,.8)', opacity: ambient ? 0.5 : 1 }}>
          {plus && !sleep && !volShow && (mode === 'home' || mode === 'watch' || mode === 'listen') && (
            <svg className="absolute inset-0 pointer-events-none" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="2" />
              <circle cx="50" cy="50" r="47" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" pathLength="100" strokeDasharray={`${pct * 100} 100`} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dasharray 1s linear' }} /></svg>)}
          <AnimatePresence mode="wait">
            <motion.span key={volShow ? 'vol' : mode + isPlaying + light + parts.join() + poi + sleep} className="relative flex flex-col items-center" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.2 }}>
              {sleep ? (<><span className="text-[56px] font-semibold">Wake</span><span className="text-[20px] uppercase tracking-widest text-white/55">tap</span></>)
              : volShow ? (<><span className="text-[96px] font-semibold tabular-nums leading-none">{volume}</span><span className="text-[22px] uppercase tracking-widest text-white/60 mt-2">Volume</span></>)
                : mode === 'seat' ? (<><span className="text-[44px] font-semibold capitalize text-center leading-tight px-6">{parts.length === 4 ? 'All' : parts.length > 1 ? `${parts.length} parts` : part}</span><span className="text-[20px] uppercase tracking-widest text-white/55">{parts.length < 4 ? 'tap: all' : 'tap: back only'}</span></>)
                  : mode === 'light' ? (<><span className="text-[76px] font-semibold tabular-nums">{light}%</span><span className="text-[20px] uppercase tracking-widest text-white/55">{light ? 'tap off' : 'tap on'}</span></>)
                    : mode === 'map' ? (<><MIcon name="plane" size={80} /><span className="text-[20px] uppercase tracking-widest text-white/55 mt-2">{poi >= 0 ? 'tap to follow' : 'turn to explore'}</span></>)
                      : plus && (mode === 'home' || mode === 'watch' || mode === 'listen') ? (<><MIcon name={isPlaying ? 'pause' : 'play'} size={96} /><span className="text-[26px] uppercase tracking-widest text-white/60 mt-1">{isPlaying ? 'Pause' : 'Play'}</span></>)
                      : mode === 'watch' || mode === 'listen' ? (<><MIcon name="play" size={96} /><span className="text-[20px] uppercase tracking-widest text-white/55 mt-2">Play</span></>)
                        : <MIcon name={isPlaying ? 'pause' : 'play'} size={104} />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>

      {/* airline wordmark, lower left of the board */}
      <div className="absolute left-[70px] bottom-[60px] flex items-center gap-4 opacity-70">
        {theme.logoUrl ? <img src={theme.logoUrl} alt={theme.airline} className="h-[56px] max-w-[180px] object-contain" />
          : plus ? <span className="block w-[64px] h-[64px]" style={{ background: accent, WebkitMask: 'url(/handset/brand/crane.png) center/contain no-repeat', mask: 'url(/handset/brand/crane.png) center/contain no-repeat' }} />
          : <svg viewBox="0 0 32 24" width="64" height="48"><path d="M1 21 L11 5 L16 13 L19.5 8 L31 21 Z" fill={accent} /></svg>}
        <span className="text-[24px] tracking-[.3em] uppercase text-white/70">{theme.airline}</span>
      </div>

      {/* info: replay the walkthrough */}
      <button id="first-info" aria-label="How to use" onClick={() => { cue('tick'); setTour(0); }}
        className="absolute right-[70px] bottom-[50px] w-[76px] h-[76px] rounded-full flex items-center justify-center text-[38px] italic text-white/55 hover:text-white transition"
        style={{ boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.2)', fontFamily: 'Georgia, serif' }}>i</button>

      {/* ---------- ENHANCED: Ask, For you, crew menu, wellness, status rail, landing nudge ---------- */}
      {plus && !sleep && (
        <PlusLayer st={ps} set={setPs} t={t} accent={accent} cue={cue} flash={flash} eta={eta} onAsk={ask} onCrew={sendCrew}
          onWake={() => { wake(); }} kidsN={KIDS.length} />
      )}

      {/* ---------- PEEK RING: shortcuts for the glass key under your thumb ---------- */}
      <AnimatePresence>{peek && (() => {
        const items = peekItems(peek.key); const mid = Math.floor(items.length / 2); const K = KEYS[peek.key];
        return (
          <motion.div key="peek" className="absolute inset-0 pointer-events-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="absolute inset-x-0 top-0" style={{ height: 1900, background: 'linear-gradient(transparent, rgba(0,0,0,.8) 40%)' }} />
            <div className="absolute inset-x-0 text-center" style={{ top: 1000 }}>
              <p className="text-[30px] font-semibold flex items-center justify-center gap-3" style={{ color: accent }}><MIcon name={K.icon} size={40} />{K.label} shortcuts</p>
              <p className="text-[22px] uppercase tracking-[.2em] text-white/50 mt-1">Slide along the edge · lift to choose</p>
            </div>
            {items.map((it, i) => {
              const th = (i - mid) * 18 * (Math.PI / 180);
              const x = DIAL.cx + 640 * Math.sin(th) - 95, y = DIAL.cy - 640 * Math.cos(th) - 130;
              const on = peek.sel === i; const isOpen = i === mid;
              return (
                <motion.div key={it.label + i} className="absolute rounded-[32px] overflow-hidden"
                  style={{ left: x, top: y, width: 190, height: 220, background: isOpen ? 'rgba(255,255,255,.1)' : 'rgba(14,18,28,.95)', boxShadow: on ? `0 0 0 3px ${accent}, 0 0 50px ${accent}` : 'inset 0 0 0 1px rgba(255,255,255,.15)' }}
                  initial={{ opacity: 0, scale: 0.5, y: 120 }} animate={{ opacity: 1, scale: on ? 1.16 : 1, y: 0 }} transition={{ type: 'spring', stiffness: 280, damping: 22, delay: Math.abs(i - mid) * 0.04 }}>
                  <div className="h-[120px] relative flex items-center justify-center"
                    style={{ background: it.art ? `url(${it.art}) center/cover` : isOpen ? 'transparent' : `linear-gradient(160deg, hsl(${it.hueX ?? hue} 40% 26%), hsl(${it.hueX ?? hue} 40% 10%))` }}>
                    {!it.art && (it.big ? <span className="text-[40px] font-semibold tabular-nums">{it.big}</span> : it.icon && <MIcon name={it.icon} size={64} off={it.off} />)}
                  </div>
                  <div className="px-4 pt-3">
                    <p className="text-[24px] font-semibold leading-tight truncate">{it.label}</p>
                    {it.sub && <p className="text-[18px] text-white/55 truncate">{it.sub}</p>}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        );
      })()}</AnimatePresence>

      {/* ---------- SLEEP MODE ---------- */}
      <AnimatePresence>{sleep && (
        <motion.div className="absolute inset-x-0 top-0" style={{ height: 1400 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}
          onPointerDown={(e) => { e.stopPropagation(); flash('Tap the centre of the dial to wake'); }}>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(rgba(0,0,0,.92) 80%, transparent)' }} />
          <motion.div className="absolute rounded-full" style={{ left: DIAL.cx - 450, top: 240, width: 900, height: 900, background: `radial-gradient(circle, hsl(${theme.followArt ? M.b : hue2} 50% 30% / .55), transparent 70%)` }}
            animate={{ scale: [0.9, 1.06, 0.9], opacity: [0.45, 0.9, 0.45] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} />
          <div className="absolute inset-x-0 text-center" style={{ top: 470 }}>
            <p className="text-[26px] uppercase tracking-[.3em] text-white/45">{plus ? t('sleepMode') : 'Sleep mode'}</p>
            <p className="text-[170px] font-light tabular-nums leading-none mt-4 text-white/85">{clock}</p>
            <div className="flex justify-center gap-4 mt-10 flex-wrap px-20">
              {['Lay flat', 'Lights off', 'Do not disturb sent to crew', 'Wake 40 min before landing'].map((t) => (
                <span key={t} className="px-6 py-3 rounded-full text-[24px] text-white/65 border border-white/15">{t}</span>
              ))}
            </div>
            {plus && <p className="text-[40px] italic mt-10 px-24" style={{ color: accent }}>“{MANTRAS[dayIndex(MANTRAS.length)]}”</p>}
            <p className="text-[24px] text-white/35 mt-10">{plus ? t('wake') : 'Tap the centre of the dial to wake'}</p>
          </div>
        </motion.div>)}</AnimatePresence>

      {/* ---------- FIRST-RUN WALKTHROUGH ---------- */}
      {tour >= 0 && (() => {
        const s = STEPS[tour]; const c = s.c, rr = s.rect; const low = c ? c.y > 1300 : (rr?.y ?? 0) > 1300;
        const spring = { type: 'spring' as const, stiffness: 120, damping: 20 };
        return (
          <div className="absolute inset-0" onPointerDown={(e) => e.stopPropagation()}>
            <svg className="absolute inset-0" width={BOARD.w} height={BOARD.h}>
              <defs><mask id="tourM"><rect width={BOARD.w} height={BOARD.h} fill="#fff" />
                {c ? <motion.circle initial={false} animate={{ cx: c.x, cy: c.y, r: c.r }} transition={spring} fill="#000" />
                  : rr && <motion.rect initial={false} animate={{ x: rr.x, y: rr.y, width: rr.w, height: rr.h }} transition={spring} rx={rr.r} fill="#000" />}
              </mask></defs>
              <rect width={BOARD.w} height={BOARD.h} fill="rgba(0,0,0,.8)" mask="url(#tourM)" />
              {c ? <motion.circle initial={false} animate={{ cx: c.x, cy: c.y, r: c.r }} transition={spring} fill="none" stroke={accent} strokeWidth="4" />
                : rr && <motion.rect initial={false} animate={{ x: rr.x, y: rr.y, width: rr.w, height: rr.h }} transition={spring} rx={rr.r} fill="none" stroke={accent} strokeWidth="4" />}
              {s.demo === 'turn' && (
                <motion.g animate={{ rotate: [0, 120, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} style={{ originX: '50%', originY: '50%' }}>
                  <rect x={DIAL.cx - DIAL.lip} y={DIAL.cy - DIAL.lip} width={DIAL.lip * 2} height={DIAL.lip * 2} fill="none" />
                  <circle cx={DIAL.cx} cy={DIAL.cy - DIAL.ring} r="46" fill={accent} opacity=".8" />
                </motion.g>
              )}
              {s.demo === 'edge' && <motion.circle cx={DIAL.cx} cy={DIAL.cy} r={DIAL.rOut + 8} fill="none" stroke={accent} strokeWidth="18" animate={{ opacity: [0.15, 0.9, 0.15] }} transition={{ duration: 1.6, repeat: Infinity }} />}
            </svg>
            <motion.div key={tour} className="absolute rounded-[48px] border border-white/15 px-14 py-12" style={{ left: 93, width: 1100, top: low ? 300 : 1480, background: 'rgba(11,14,22,.96)' }}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <p className="text-[24px] uppercase tracking-[.25em]" style={{ color: accent }}>How to use · {tour + 1} of {STEPS.length}</p>
              <p className="text-[60px] font-semibold mt-2">{s.t}</p>
              <p className="text-[36px] text-white/70 mt-4 leading-snug">{s.b}</p>
              <div className="flex items-center mt-10 gap-3">
                {STEPS.map((_, i) => <span key={i} className="h-3 rounded-full transition-all" style={{ width: i === tour ? 44 : 12, background: i === tour ? accent : 'rgba(255,255,255,.25)' }} />)}
                <span className="flex-1" />
                <button id="first-tour-skip" onClick={endTour} className="px-8 py-4 text-[30px] text-white/55">Skip</button>
                <button id="first-tour-next" onClick={() => { cue('tick'); if (tour === STEPS.length - 1) endTour(); else setTour(tour + 1); }}
                  className="px-10 py-4 rounded-full text-[30px] font-semibold text-black" style={{ background: accent }}>{tour === STEPS.length - 1 ? 'Got it' : 'Next'}</button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* ---------- ENHANCED: standby night-light + wake alarm ---------- */}
      <AnimatePresence>{plus && ambient && !sleep && !alarm && tour < 0 && (
        <Standby night={quietOn || (mood === 'auto' ? autoMood() : mood) === 'night'} eta={eta} arrival={new Date(Date.now() + (1 - flight) * 10.5 * 3600e3).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} onWake={() => { wake(); }} />)}
      </AnimatePresence>
      <AnimatePresence>{alarm && (
        <WakeAlarm accent={accent} onUp={() => { cue('wake'); setAlarm(false); setAmbient(false); if (sleep) exitSleep(); setScene('wake'); setLight(55); setMatchArt(false); setPs({ wake: false }); flash('Good morning · lights up'); }}
          onSnooze={() => { cue('tick'); setAlarm(false); flash('Snoozed · 10 minutes'); }} />)}
      </AnimatePresence>

      {/* 6-bit dither: breaks gradient banding on low-depth panels */}
      {dither && <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: NOISE, opacity: 0.06, mixBlendMode: 'overlay' }} />}
    </div>
    </MotionConfig>
  );
}

function SoftBtn({ children, onPress, onHold, label, id, active, accent, disabled, size = 130 }: { children: React.ReactNode; onPress: () => void; onHold?: () => void; label: string; id?: string; active?: boolean; accent?: string; disabled?: boolean; size?: number }) {
  const hold = useRef<{ t: ReturnType<typeof setTimeout> | null; fired: boolean }>({ t: null, fired: false });
  const clear = () => { if (hold.current.t) clearTimeout(hold.current.t); hold.current.t = null; };
  return (
    <motion.button id={id} aria-label={label} whileTap={{ scale: 0.9 }}
      onPointerDown={(e) => { e.stopPropagation(); hold.current.fired = false; if (onHold) hold.current.t = setTimeout(() => { hold.current.fired = true; onHold(); }, 550); }}
      onPointerUp={clear} onPointerLeave={clear} onContextMenu={(e) => { if (onHold) e.preventDefault(); }}
      onClick={() => { if (hold.current.fired) { hold.current.fired = false; return; } onPress(); }}
      className="rounded-full flex items-center justify-center" style={{ width: size, height: size, opacity: disabled ? 0.35 : 1,
        background: active ? accent : 'rgba(255,255,255,.07)', color: active ? '#000' : '#fff', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.14)' }}>
      {children}
    </motion.button>
  );
}

/* Mood particles: stars (night), snow (winter), sparkles (new year), lanterns (lunar new year) */
function MoodFx({ fx }: { fx: Fx }) {
  const items = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: (i * 397) % 1286, y: (i * 613) % 1300, d: 6 + (i % 7) * 1.7, s: 4 + (i % 5) * 2, delay: (i % 9) * 0.8 })), []);
  if (fx === 'none') return null;
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {items.map((p, i) => fx === 'snow' ? (
        <motion.span key={i} className="absolute rounded-full bg-white" style={{ left: p.x, top: -20, width: p.s, height: p.s, opacity: 0.45 }}
          animate={{ y: [0, 2620], x: [0, 40, -30, 0] }} transition={{ duration: p.d * 3, delay: p.delay, repeat: Infinity, ease: 'linear' }} />
      ) : fx === 'lantern' ? (
        <motion.span key={i} className="absolute" style={{ left: p.x, top: 2600, width: p.s * 5, height: p.s * 6, borderRadius: '40%', background: 'radial-gradient(circle, hsl(10 90% 60% / .5), transparent 70%)' }}
          animate={{ y: [0, -2750] }} transition={{ duration: p.d * 4, delay: p.delay * 2, repeat: Infinity, ease: 'linear' }} />
      ) : (
        <motion.span key={i} className="absolute rounded-full" style={{ left: p.x, top: p.y, width: p.s, height: p.s, background: fx === 'sparkle' ? 'hsl(45 90% 70%)' : '#fff' }}
          animate={{ opacity: [0, fx === 'sparkle' ? 0.9 : 0.55, 0], scale: fx === 'sparkle' ? [0.4, 1.4, 0.4] : 1 }} transition={{ duration: p.d / 2, delay: p.delay, repeat: Infinity }} />
      ))}
    </div>
  );
}
