'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Theme, Library, Item } from './HandsetCompact';
import { playCue, type Cue } from './firstHaptics';
import { MIcon, type IconName } from './firstIcons';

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

export default function HandsetFirst({ theme, lib, sim6, dither, sound, haptic }: {
  theme: Theme; lib: Library; sim6: boolean; dither: boolean; sound: boolean; haptic: boolean;
}) {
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
  const [part, setPart] = useState<keyof Seat>('back');
  const [zoom, setZoom] = useState(1);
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
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cue = useCallback((c: Cue) => playCue(c, { sound, haptic }), [sound, haptic]);
  const hue = theme.followArt ? playing.hue : (() => { const h = theme.primary.replace('#', ''); const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round(hh * 60 + 360) % 360; })();
  const accent = `hsl(${hue} 72% 68%)`;
  const accent2 = `hsl(${hue + 50} 75% 62%)`;

  // clocks
  useEffect(() => { if (!isPlaying) return; const id = setInterval(() => setPos((p) => (p + 1) % Math.max(1, playing.duration)), 1000); return () => clearInterval(id); }, [isPlaying, playing]);
  useEffect(() => { const id = setInterval(() => setFlight((f) => (f >= 0.98 ? 0.1 : f + 0.0004)), 1000); return () => clearInterval(id); }, []);
  const bumpIdle = useCallback(() => { if (idle.current) clearTimeout(idle.current); idle.current = setTimeout(() => setAmbient(true), 20000); }, []);
  useEffect(() => { bumpIdle(); return () => { if (idle.current) clearTimeout(idle.current); }; }, [bumpIdle]);
  const flash = (t: string) => setToast({ t, n: Date.now() });
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 1800); return () => clearTimeout(id); }, [toast]);
  useEffect(() => { if (!volShow) return; const id = setTimeout(() => setVolShow(0), 1400); return () => clearTimeout(id); }, [volShow]);

  /** returns true if this interaction only woke the screen */
  const wake = () => { bumpIdle(); if (ambient) { setAmbient(false); cue('wake'); return true; } return false; };

  const go = (m: Mode, viaKey?: number) => {
    if (m === mode) return;
    setHistory((h) => [...h.slice(-8), mode]); setMode(m); setSheet(false); setCarousel(0);
    if (viaKey !== undefined) { setBridge({ i: viaKey, n: Date.now() }); setTimeout(() => cue('bridge'), 260); }
  };
  const back = () => { if (wake()) return; cue('tick'); if (sheet) return setSheet(false); const h = [...history]; const m = h.pop(); if (m) { setHistory(h); setMode(m); } };

  const watchList: Item[] = watchCat === 'Games' ? GAMES : lib[watchCat];
  const listenList = lib.Music;
  const carouselList = mode === 'watch' ? watchList : listenList;

  /* ---------- rotary ring: mode-aware ---------- */
  const rotate = (d: 1 | -1) => {
    bumpIdle();
    setRingAngle((a) => a + d * 15);
    if (mode === 'seat') {
      setSeat((s) => { const v = clamp(s[part] + d * 5, 0, 100); if (v === s[part]) cue('boundary'); else cue('detent'); return { ...s, [part]: v }; });
    } else if (mode === 'light') {
      setLight((l) => { const v = clamp(l + d * 5, 0, 100); cue(v === l ? 'boundary' : 'detent'); return v; });
    } else if (mode === 'map') {
      setZoom((z) => { const v = clamp(+(z + d * 0.25).toFixed(2), 1, 3); cue(v === z ? 'boundary' : 'detent'); return v; });
    } else if ((mode === 'watch' || mode === 'listen') && carouselList.length) {
      setCarousel((c) => { const v = clamp(c + d, 0, carouselList.length - 1); cue(v === c ? 'boundary' : 'detent'); return v; });
    } else {
      setVolume((v) => { const n = clamp(v + d, 0, 20); cue(n === v ? 'boundary' : 'detent'); return n; }); setVolShow(Date.now());
    }
  };

  const toLocal = (e: { clientX: number; clientY: number }) => {
    const r = board.current!.getBoundingClientRect(); const k = r.width / BOARD.w;
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  /* Donut gestures: a short touch = press that glass segment; sliding around the ring = rotary (15° detents) */
  const ringDrag = useRef<{ a: number; acc: number; travel: number; start: number } | null>(null);
  const angleAt = (p: { x: number; y: number }) => Math.atan2(p.y - DIAL.cy, p.x - DIAL.cx) * (180 / Math.PI);
  const onDonutDown = (e: React.PointerEvent) => {
    const p = toLocal(e); const r = Math.hypot(p.x - DIAL.cx, p.y - DIAL.cy);
    if (r < DIAL.rIn || r > DIAL.lip) return; // hole and outside are not glass
    if (wake()) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const a = angleAt(p); ringDrag.current = { a, acc: 0, travel: 0, start: a };
  };
  const onDonutMove = (e: React.PointerEvent) => {
    const r = ringDrag.current; if (!r) return;
    const a = angleAt(toLocal(e)); let d = a - r.a; if (d > 180) d -= 360; if (d < -180) d += 360;
    r.a = a; r.acc += d; r.travel += Math.abs(d);
    if (r.travel > 8) setDragAngle(a);
    while (r.acc >= 15) { r.acc -= 15; rotate(1); }
    while (r.acc <= -15) { r.acc += 15; rotate(-1); }
  };
  const onDonutUp = () => {
    const r = ringDrag.current; ringDrag.current = null; setDragAngle(null);
    if (!r || r.travel > 8) return;
    const idx = ((Math.round((r.start + 90) / 60) % 6) + 6) % 6;
    pressKey(idx);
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
    if (wake()) return;
    cue('select');
    if (mode === 'watch' || mode === 'listen') {
      const it = carouselList[carousel]; if (!it) return cue('error');
      if (it.duration <= 1) { flash(`${it.title} · opening on your screen`); return; }
      setPlaying(it); setPos(0); setIsPlaying(true); flash('Playing on your screen'); go('home');
    } else if (mode === 'light') setLight((l) => (l ? 0 : 70));
    else if (mode === 'seat') { const order: (keyof Seat)[] = ['head', 'back', 'legs', 'feet']; setPart((p) => order[(order.indexOf(p) + 1) % 4]); }
    else if (mode === 'map') setZoom(1);
    else setIsPlaying((x) => !x);
  };
  const toggleCall = () => { if (wake()) return; cue('call'); setCall((c) => !c); };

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
  const ringPct = mode === 'seat' ? seat[part] / 100 : mode === 'light' ? light / 100 : mode === 'map' ? (zoom - 1) / 2 : volume / 20;
  const activeKey = KEYS.findIndex((k) => k.mode === mode);

  /* ---------- seat silhouette geometry ---------- */
  const seatSvg = () => {
    const hip = { x: 560, y: 600 }, pan = 260;
    const ba = (10 + seat.back * 0.8) * (Math.PI / 180); // from vertical, leaning back (left)
    const backEnd = { x: hip.x - 380 * Math.sin(ba), y: hip.y - 380 * Math.cos(ba) };
    const ha = ba + (seat.head - 30) * 0.004;
    const headEnd = { x: backEnd.x - 120 * Math.sin(ha), y: backEnd.y - 120 * Math.cos(ha) };
    const knee = { x: hip.x + pan, y: hip.y };
    const la = (seat.legs * 0.9) * (Math.PI / 180); // from straight down → forward
    const legEnd = { x: knee.x + 260 * Math.sin(la), y: knee.y + 260 * Math.cos(la) };
    const footEnd = { x: legEnd.x + (60 + seat.feet * 1.6) * Math.sin(la), y: legEnd.y + (60 + seat.feet * 1.6) * Math.cos(la) };
    const seg = (k: keyof Seat | 'pan', a: { x: number; y: number }, b: { x: number; y: number }, w: number) => (
      <motion.line key={k} initial={false} animate={{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }} transition={{ type: 'spring', stiffness: 120, damping: 18 }}
        stroke={k === part ? accent : 'rgba(255,255,255,.55)'} strokeWidth={w} strokeLinecap="round"
        style={{ filter: k === part ? `drop-shadow(0 0 18px ${accent})` : 'none' }} />
    );
    return (
      <svg viewBox="0 0 1186 760" className="w-full" style={{ height: 760 }}>
        <line x1="80" y1="720" x2="1106" y2="720" stroke="rgba(255,255,255,.12)" strokeWidth="4" strokeDasharray="8 14" />
        {seg('back', hip, backEnd, 64)}
        {seg('head', backEnd, headEnd, 70)}
        {seg('pan', hip, knee, 70)}
        {seg('legs', knee, legEnd, 56)}
        {seg('feet', legEnd, footEnd, 44)}
        <line x1={hip.x + 130} y1={hip.y + 30} x2={hip.x + 130} y2="720" stroke="rgba(255,255,255,.2)" strokeWidth="18" strokeLinecap="round" />
      </svg>
    );
  };

  return (
    <div ref={board} className="relative select-none touch-none overflow-hidden text-white"
      style={{ width: BOARD.w, height: BOARD.h, borderRadius: BOARD.r, border: '1px solid rgba(255,255,255,.22)', background: '#030305', fontFamily: theme.font, filter: sim6 ? 'url(#p6bit)' : undefined }}>
      {/* 6-bit posterize filter: 64 levels per channel */}
      <svg width="0" height="0" className="absolute">
        <filter id="p6bit" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%"><feComponentTransfer>
          {(['R', 'G', 'B'] as const).map((c) => React.createElement(`feFunc${c}`, { key: c, type: 'discrete', tableValues: Array.from({ length: 64 }, (_, i) => (i / 63).toFixed(3)).join(' ') }))}
        </feComponentTransfer></filter>
      </svg>

      {/* ambient backdrop: ≤3-stop gradients (banding-safe on 6-bit) */}
      <motion.div className="absolute inset-0" animate={{ opacity: ambient ? 0.35 : 1 }} transition={{ duration: 1.2 }}
        style={{ background: `radial-gradient(1100px 900px at 20% 8%, hsl(${hue} 55% 20%), transparent 70%), radial-gradient(1000px 1000px at 90% 75%, hsl(${hue + 50} 55% 16%), transparent 70%)`, transition: 'background 1.5s' }} />

      {/* ---------- SOFT STRIP ---------- */}
      <motion.div className="absolute flex items-center justify-between" style={{ left: 60, right: 60, top: 70, height: 130 }} animate={{ opacity: ambient ? 0.25 : 1 }}>
        <SoftBtn id="first-back" onPress={back} label="Back" disabled={!history.length && !sheet}><MIcon name="back" size={56} /></SoftBtn>
        <div className="text-center leading-tight">
          <p className="text-[46px] font-semibold tabular-nums">{clock}</p>
          <p className="text-[26px] text-white/50 tracking-[.2em] uppercase">Seat 2A · LAX → LHR</p>
        </div>
        <div className="flex gap-5">
          <SoftBtn id="first-home" onPress={() => { if (wake()) return; cue('tick'); go('home'); }} label="Home"><MIcon name="home" size={52} /></SoftBtn>
          <SoftBtn id="first-call" onPress={toggleCall} label="Call" active={call} accent={accent}>
            <MIcon name="bell" size={52} />
          </SoftBtn>
        </div>
      </motion.div>

      {/* ---------- STAGE ---------- */}
      <div id="first-stage" className="absolute overflow-hidden" onPointerDown={onStageDown} onPointerUp={onStageUp} onPointerLeave={() => { if (g.current?.hp) clearTimeout(g.current.hp); g.current = null; }}
        style={{ left: STAGE.x, top: STAGE.y, width: STAGE.w, height: STAGE.h, borderRadius: STAGE.r, background: 'rgba(255,255,255,.035)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
        <AnimatePresence mode="wait">
          <motion.div key={ambient ? 'ambient' : mode} className="absolute inset-0" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>
            {ambient ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center opacity-60">
                <MapArt flight={flight} zoom={1.2} accent={accent} dim />
                <p className="absolute bottom-16 text-[40px] text-white/60 tracking-widest">{clock} · tap to wake</p>
              </div>
            ) : mode === 'home' ? (
              <div className="absolute inset-0">
                <div className="relative h-[480px]">
                  {playing.art ? <img src={playing.art} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ maskImage: 'linear-gradient(black 55%, transparent)' }} />
                    : <div className="absolute inset-0" style={{ background: `linear-gradient(160deg, hsl(${playing.hue} 50% 30%), transparent)` }} />}
                  <AnimatePresence>{seek && (
                    <motion.div key={seek.n} className="absolute top-0 bottom-0 flex items-center justify-center" style={{ [seek.d < 0 ? 'left' : 'right']: 0, width: '45%', background: `radial-gradient(circle at ${seek.d < 0 ? '0%' : '100%'} 50%, rgba(255,255,255,.22), transparent 70%)` } as React.CSSProperties}
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
                      <span className="flex items-center gap-4 text-[56px] font-semibold">{seek.d < 0 ? <><MIcon name="rewind" size={72} />15</> : <>15<MIcon name="forward" size={72} /></>}</span>
                    </motion.div>)}</AnimatePresence>
                  <p className="absolute left-14 top-10 text-[28px] tracking-[.25em] uppercase" style={{ color: accent }}>Now playing · {playing.kind}</p>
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
                    {upNext.map((it) => (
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
                  <p className="text-[24px] text-white/35 mt-4 tracking-widest uppercase">Turn the glass ring or swipe · tap the centre to play</p>
                </div>
              </div>
            ) : mode === 'seat' ? (
              <div className="absolute inset-0 px-14 pt-10">
                <p className="text-[28px] tracking-[.25em] uppercase" style={{ color: accent }}>Seat · {part}</p>
                <p className="text-[64px] font-semibold">{Math.round(seat[part])}%</p>
                <div className="-mx-14">{seatSvg()}</div>
                <div className="flex gap-4 -mt-6">
                  {(['head', 'back', 'legs', 'feet'] as (keyof Seat)[]).map((k) => (
                    <button key={k} onPointerDown={(e) => e.stopPropagation()} onClick={() => { cue('tick'); setPart(k); }}
                      className="flex-1 py-6 rounded-[28px] text-[30px] capitalize border" style={{ borderColor: part === k ? accent : 'rgba(255,255,255,.12)', background: part === k ? 'rgba(255,255,255,.1)' : 'transparent' }}>{k}</button>
                  ))}
                </div>
                <div className="flex gap-4 mt-5">
                  {Object.keys(SEAT_PRESETS).map((k) => (
                    <button key={k} onPointerDown={(e) => e.stopPropagation()} onClick={() => { cue('select'); setSeat(SEAT_PRESETS[k]); flash(k); }}
                      className="flex-1 py-6 rounded-[28px] text-[28px] bg-white/6 border border-white/10">{k}</button>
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
                <MapArt flight={flight} zoom={zoom} accent={accent} />
                <div className="absolute left-10 right-10 bottom-10 grid grid-cols-3 gap-4">
                  {[['Time to London', fmt(Math.round((1 - flight) * 10.5 * 3600))], ['Altitude', '38,000 ft'], ['Ground speed', '572 mph'], ['Local time LHR', new Date(Date.now() + 8 * 3600e3).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })], ['Outside', '−56 °C'], ['Distance left', `${Math.round((1 - flight) * 5456).toLocaleString()} mi`]].map(([k, v]) => (
                    <div key={k} className="rounded-[28px] bg-black/45 backdrop-blur border border-white/10 px-6 py-5">
                      <p className="text-[22px] uppercase tracking-widest text-white/45">{k}</p>
                      <p className="text-[40px] font-semibold tabular-nums">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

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
      <div className="absolute" style={{ left: DIAL.cx - DIAL.lip, top: DIAL.cy - DIAL.lip, width: DIAL.lip * 2, height: DIAL.lip * 2 }}>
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
              <motion.span animate={{ scale: on ? 1.08 : 1 }} style={{ color: on ? '#fff' : 'rgba(255,255,255,.72)', filter: on ? `drop-shadow(0 0 12px ${accent})` : 'none' }}>
                <MIcon name={k.icon} size={84} off={lightOff && mode === 'light'} />
              </motion.span>
              <span className="text-[24px] mt-1" style={{ color: on ? '#fff' : 'rgba(255,255,255,.5)' }}>{k.label}</span>
            </div>
          );
        })}

        {/* centre hole: touch display seen through the donut */}
        <motion.button id="first-hole" aria-label="Select / play" onClick={pressHole} whileTap={{ scale: 0.96 }}
          className="absolute rounded-full flex flex-col items-center justify-center overflow-hidden"
          style={{ left: DIAL.lip - DIAL.rIn + 18, top: DIAL.lip - DIAL.rIn + 18, width: (DIAL.rIn - 18) * 2, height: (DIAL.rIn - 18) * 2,
            background: `radial-gradient(circle at 50% 70%, hsl(${hue} 55% 22%), #050507 75%)`, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1), inset 0 10px 30px rgba(0,0,0,.8)', opacity: ambient ? 0.5 : 1 }}>
          <AnimatePresence mode="wait">
            <motion.span key={volShow ? 'vol' : mode + isPlaying + light + part + zoom} className="relative flex flex-col items-center" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.2 }}>
              {volShow ? (<><span className="text-[96px] font-semibold tabular-nums leading-none">{volume}</span><span className="text-[22px] uppercase tracking-widest text-white/60 mt-2">Volume</span></>)
                : mode === 'seat' ? (<><span className="text-[52px] font-semibold capitalize">{part}</span><span className="text-[20px] uppercase tracking-widest text-white/55">tap to switch</span></>)
                  : mode === 'light' ? (<><span className="text-[76px] font-semibold tabular-nums">{light}%</span><span className="text-[20px] uppercase tracking-widest text-white/55">{light ? 'tap off' : 'tap on'}</span></>)
                    : mode === 'map' ? (<><span className="text-[68px] font-semibold">{zoom.toFixed(1)}×</span><span className="text-[20px] uppercase tracking-widest text-white/55">reset</span></>)
                      : mode === 'watch' || mode === 'listen' ? (<><MIcon name="play" size={96} /><span className="text-[20px] uppercase tracking-widest text-white/55 mt-2">Play</span></>)
                        : <MIcon name={isPlaying ? 'pause' : 'play'} size={104} />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>

      {/* airline wordmark, lower left of the board */}
      <div className="absolute left-[70px] bottom-[60px] flex items-center gap-4 opacity-70">
        {theme.logoUrl ? <img src={theme.logoUrl} alt={theme.airline} className="h-[56px] max-w-[180px] object-contain" />
          : <svg viewBox="0 0 32 24" width="64" height="48"><path d="M1 21 L11 5 L16 13 L19.5 8 L31 21 Z" fill={accent} /></svg>}
        <span className="text-[24px] tracking-[.3em] uppercase text-white/70">{theme.airline}</span>
      </div>

      {/* 6-bit dither: breaks gradient banding on low-depth panels */}
      {dither && <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: NOISE, opacity: 0.06, mixBlendMode: 'overlay' }} />}
    </div>
  );
}

function SoftBtn({ children, onPress, label, id, active, accent, disabled, size = 130 }: { children: React.ReactNode; onPress: () => void; label: string; id?: string; active?: boolean; accent?: string; disabled?: boolean; size?: number }) {
  return (
    <motion.button id={id} aria-label={label} whileTap={{ scale: 0.9 }} onPointerDown={(e) => e.stopPropagation()} onClick={onPress}
      className="rounded-full flex items-center justify-center" style={{ width: size, height: size, opacity: disabled ? 0.35 : 1,
        background: active ? accent : 'rgba(255,255,255,.07)', color: active ? '#000' : '#fff', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.14)' }}>
      {children}
    </motion.button>
  );
}

function MapArt({ flight, zoom, accent, dim }: { flight: number; zoom: number; accent: string; dim?: boolean }) {
  const A = { x: 230, y: 520 }, B = { x: 960, y: 380 }, C = { x: 600, y: 80 };
  const at = (t: number) => ({ x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * C.x + t * t * B.x, y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * C.y + t * t * B.y });
  const p = at(flight), p2 = at(Math.min(1, flight + 0.01));
  const ang = Math.atan2(p2.y - p.y, p2.x - p.x) * (180 / Math.PI);
  return (
    <motion.svg viewBox="0 0 1186 800" className="absolute inset-x-0 top-0 w-full" style={{ height: 800 }} animate={{ scale: zoom }} transition={{ type: 'spring', stiffness: 80, damping: 18 }}>
      {Array.from({ length: 9 }).map((_, i) => <path key={'la' + i} d={`M 0 ${80 + i * 80} Q 593 ${40 + i * 80} 1186 ${80 + i * 80}`} stroke="rgba(255,255,255,.06)" fill="none" strokeWidth="2" />)}
      {Array.from({ length: 13 }).map((_, i) => <path key={'lo' + i} d={`M ${i * 100} 0 Q ${i * 100 + (i - 6) * 12} 400 ${i * 100} 800`} stroke="rgba(255,255,255,.05)" fill="none" strokeWidth="2" />)}
      {/* stylised land masses */}
      <path d="M60 300 C 140 200 300 220 360 320 C 400 420 330 600 250 640 C 180 600 120 480 60 300Z" fill="rgba(255,255,255,.06)" />
      <path d="M860 260 C 920 200 1060 220 1120 300 C 1140 380 1060 470 980 470 C 900 440 850 340 860 260Z" fill="rgba(255,255,255,.06)" />
      <path d="M520 120 C 600 90 700 110 720 170 C 700 220 600 230 540 200Z" fill="rgba(255,255,255,.05)" />
      <path d={`M ${A.x} ${A.y} Q ${C.x} ${C.y} ${B.x} ${B.y}`} stroke="rgba(255,255,255,.25)" strokeWidth="4" strokeDasharray="4 16" fill="none" strokeLinecap="round" />
      <motion.path d={`M ${A.x} ${A.y} Q ${C.x} ${C.y} ${B.x} ${B.y}`} stroke={accent} strokeWidth="6" fill="none" strokeLinecap="round" animate={{ pathLength: flight }} transition={{ duration: 1 }} />
      {[[A, 'LAX'], [B, 'LHR']].map(([pt, n]) => (
        <g key={n as string}><circle cx={(pt as typeof A).x} cy={(pt as typeof A).y} r="12" fill="#fff" /><text x={(pt as typeof A).x} y={(pt as typeof A).y + 52} fill="rgba(255,255,255,.7)" fontSize="34" textAnchor="middle">{n as string}</text></g>
      ))}
      <g transform={`translate(${p.x} ${p.y}) rotate(${ang})`}>
        {!dim && <circle r="46" fill={accent} opacity=".18" />}
        <path d="M -26 0 L 26 0 M 4 0 L -10 -22 M 4 0 L -10 22 M -22 0 L -28 -10 M -22 0 L -28 10" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      </g>
    </motion.svg>
  );
}
