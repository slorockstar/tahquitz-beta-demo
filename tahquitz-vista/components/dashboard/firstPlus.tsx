'use client';
/* Meridian First · ENHANCED layer. Everything here is only rendered when `plus` is on,
   so the Classic handset stays exactly as it was. Coordinates are Figma/board pixels. */
import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MIcon, type IconName } from './firstIcons';
import { LANGS, DAILY, MANTRAS, dayIndex, isRtl, type Lang } from './firstI18n';
import { SUGGEST } from './firstCommand';

export type Panel = null | 'hub' | 'wellness' | 'calm' | 'daily' | 'arrival' | 'a11y' | 'lang' | 'crew' | 'ask' | 'together';
export type PlusState = {
  lang: Lang; kids: boolean; dnd: boolean; quiet: boolean; large: boolean; contrast: boolean; motion: boolean; speak: boolean;
  together: boolean; panel: Panel; crew: { items: string[]; stage: 0 | 1 | 2 } | null; nudge: boolean; spa: string | null;
};
export const PLUS0: PlusState = { lang: 'en', kids: false, dnd: false, quiet: true, large: false, contrast: false, motion: false, speak: false, together: false, panel: null, crew: null, nudge: false, spa: null };

const STAGE = { x: 50, y: 230, w: 1186, h: 1100, r: 56 };

/* ---------- Crane mark (simplified outline, demo only — airline supplies the official file) ---------- */
export function CraneMark({ color, w = 3 }: { color: string; w?: number }) {
  return (
    <g fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 47 L23 41.5 Q27 39.5 30 42.5 Q39 51 52 51.5 L83 46 Q76 57 60 61 Q42 64 31 53.5 Q27 49 23.5 48.5 Z" />
      <path d="M42 50 Q55 33 80 27 M48 51 Q60 37 84 33.5 M54 51.5 Q65 42 86 40.5 M38 47.5 Q47 38 62 31" />
      <path d="M58 61 L69 72 L79 72.5 M52 61.5 L62 72" />
      <circle cx="24.5" cy="44" r="1.1" fill={color} />
    </g>
  );
}
/** Big crane behind the dial: starts zoomed on the wing tip, pulls back to reveal the bird, then the circle draws itself. */
export function CraneFooter({ color, replay, still }: { color: string; replay: number; still: boolean }) {
  return (
    <div className="absolute pointer-events-none" style={{ left: 643 - 560, top: 1960 - 560, width: 1120, height: 1120, opacity: still ? 0.05 : 0.1 }}>
      <motion.svg key={replay} width="1120" height="1120" initial={{ viewBox: '70 22 18 18' } as never}
        animate={{ viewBox: '0 0 100 100' } as never} transition={{ duration: still ? 0 : 6.5, ease: [0.25, 0.1, 0.1, 1] }}>
        <CraneMark color={color} w={1.4} />
        <motion.circle cx="50" cy="50" r="47" fill="none" stroke={color} strokeWidth="1.4"
          initial={{ pathLength: still ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: still ? 0 : 5.2, duration: 2.2, ease: 'easeInOut' }}
          style={{ rotate: -90, originX: '50%', originY: '50%' }} />
      </motion.svg>
    </div>
  );
}

/* ---------- WebAudio spa sounds (generated, no files) ---------- */
export function useSpa(kind: string | null, enabled: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!kind || !enabled) return;
    const C = ctx.current ?? new AudioContext(); ctx.current = C; void C.resume();
    const len = C.sampleRate * 4, buf = C.createBuffer(1, len, C.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = kind.startsWith('White') ? w * 0.25 : last * 3.2; }
    const src = C.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = C.createBiquadFilter(); f.type = kind === 'Rain' ? 'highpass' : 'lowpass'; f.frequency.value = kind === 'Rain' ? 900 : kind === 'Forest' ? 1600 : 500;
    const g = C.createGain(); g.gain.value = 0;
    g.gain.linearRampToValueAtTime(kind === 'Rain' ? 0.5 : 0.35, C.currentTime + 1.5);
    let lfo: OscillatorNode | null = null;
    if (kind === 'Ocean') { lfo = C.createOscillator(); lfo.frequency.value = 0.12; const lg = C.createGain(); lg.gain.value = 0.25; lfo.connect(lg).connect(g.gain); lfo.start(); }
    src.connect(f).connect(g).connect(C.destination); src.start();
    return () => { g.gain.linearRampToValueAtTime(0, C.currentTime + 0.6); setTimeout(() => { src.stop(); lfo?.stop(); }, 700); };
  }, [kind, enabled]);
}

/* ---------- shared glass panel over the stage ---------- */
function Sheet({ title, icon, accent, onClose, children, rtl, contrast }: { title: string; icon: IconName; accent: string; onClose: () => void; children: React.ReactNode; rtl: boolean; contrast: boolean }) {
  return (
    <motion.div dir={rtl ? 'rtl' : 'ltr'} className="absolute overflow-hidden" onPointerDown={(e) => e.stopPropagation()}
      style={{ left: STAGE.x, top: STAGE.y, width: STAGE.w, height: STAGE.h, borderRadius: STAGE.r, background: contrast ? '#000' : 'rgba(8,10,16,.94)', boxShadow: `inset 0 0 0 ${contrast ? 3 : 1}px rgba(255,255,255,${contrast ? 0.6 : 0.14})`, backdropFilter: 'blur(30px)' }}
      initial={{ opacity: 0, y: 40, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: 0.98 }} transition={{ type: 'spring', stiffness: 220, damping: 26 }}>
      <div className="flex items-center gap-5 px-14 pt-12 pb-6">
        <span style={{ color: accent }}><MIcon name={icon} size={60} /></span>
        <p className="text-[52px] font-semibold flex-1">{title}</p>
        <button onClick={onClose} aria-label="Close" className="w-[96px] h-[96px] rounded-full bg-white/8 text-[44px] text-white/70">×</button>
      </div>
      <div className="px-14 pb-12 overflow-y-auto" style={{ height: STAGE.h - 170 }}>{children}</div>
    </motion.div>
  );
}
const Tile = ({ icon, label, sub, on, accent, onClick, onHold }: { icon: IconName; label: string; sub?: string; on?: boolean; accent: string; onClick: () => void; onHold?: () => void }) => {
  const t = useRef<ReturnType<typeof setTimeout> | null>(null); const fired = useRef(false);
  return (
    <motion.button whileTap={{ scale: 0.96 }} onClick={() => { if (!fired.current) onClick(); fired.current = false; }}
      onPointerDown={() => { if (onHold) t.current = setTimeout(() => { fired.current = true; onHold(); }, 2000); }}
      onPointerUp={() => { if (t.current) clearTimeout(t.current); }} onPointerLeave={() => { if (t.current) clearTimeout(t.current); }}
      className="rounded-[36px] p-7 text-start flex flex-col gap-3 border" style={{ background: on ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.04)', borderColor: on ? accent : 'rgba(255,255,255,.1)' }}>
      <span style={{ color: on ? accent : '#fff' }}><MIcon name={icon} size={64} /></span>
      <span className="text-[34px] font-semibold leading-tight">{label}</span>
      {sub && <span className="text-[24px] text-white/50 leading-snug">{sub}</span>}
    </motion.button>
  );
};
const Row = ({ label, on, accent, onClick }: { label: string; on: boolean; accent: string; onClick: () => void }) => (
  <button onClick={onClick} className="w-full flex items-center justify-between py-7 border-b border-white/10 text-[38px]">
    <span>{label}</span>
    <span className="w-[120px] h-[64px] rounded-full relative transition-colors" style={{ background: on ? accent : 'rgba(255,255,255,.15)' }}>
      <motion.span className="absolute top-[6px] w-[52px] h-[52px] rounded-full bg-white" animate={{ left: on ? 62 : 6 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
    </span>
  </button>
);

const CREW = ['clearTable', 'makeBed', 'plates', 'snack', 'blanket', 'bag', 'wakeMeal', 'surprise'];
const DRINKS = ['Still water', 'Sparkling water', 'Champagne', 'Coffee', 'Tea', 'Orange juice'];
const NOISES: [string, string][] = [
  ['A thud under your feet after take-off', 'The wheels folding away. Totally normal.'],
  ['A whirring sound from the wings', 'Flaps moving to help the plane fly slower and smoother.'],
  ['A “ding” chime', 'Pilots and crew talking to each other. Not an alarm.'],
  ['A gentle bump or wobble', 'Turbulence is like a boat on small waves. The plane is built for far more.'],
  ['Engines go quieter', 'The plane has reached cruising height and is easing off power.'],
];
const ARRIVAL: [IconName, string, string][] = [
  ['wind', 'London · 6 °C', 'Light rain, clearing by 3 pm'], ['map', 'Terminal 2', 'Gate B42 · 9 min walk to passport control'],
  ['plane', 'Connection LH 902', 'To Frankfurt · Gate A18 · boarding 11:05'], ['bag', 'Bags', 'Belt 7 · priority bags first'],
  ['users', 'Into the city', 'Heathrow Express 15 min · taxi ~55 min · Uber ~£48'], ['sparkle', 'Wi-Fi', 'Lounge: LH-FIRST · code CRANE26'],
];

export function PlusLayer({ st, set, t, accent, cue, flash, eta, onAsk, onCrew, onWake, kidsN }: {
  st: PlusState; set: (p: Partial<PlusState>) => void; t: (k: string) => string; accent: string;
  cue: (c: 'tick' | 'select' | 'detent' | 'hardpress' | 'call' | 'wake' | 'bridge') => void; flash: (s: string) => void; eta: string;
  onAsk: (q: string) => { lines: string[]; undo?: () => void }; onCrew: (items: string[]) => void; onWake: () => void; kidsN: number;
}) {
  const rtl = isRtl(st.lang); const close = () => set({ panel: null }); const fs = st.large ? 1.15 : 1;
  const [sel, setSel] = useState<string[]>([]); const [drinkOpen, setDrinkOpen] = useState(false);
  const [q, setQ] = useState(''); const [res, setRes] = useState<{ lines: string[]; undo?: () => void } | null>(null); const [listening, setListening] = useState(false);
  const [phase, setPhase] = useState(0);
  const card = DAILY[dayIndex(DAILY.length)], mantra = MANTRAS[dayIndex(MANTRAS.length)];

  // crew status: received → on the way → done
  useEffect(() => { if (!st.crew || st.crew.stage === 2) return; const id = setTimeout(() => set({ crew: { ...st.crew!, stage: (st.crew!.stage + 1) as 1 | 2 } }), st.crew.stage === 0 ? 2500 : 6000); return () => clearTimeout(id); }, [st.crew, set]);
  useEffect(() => { if (st.crew?.stage !== 2) return; const id = setTimeout(() => set({ crew: null }), 3500); return () => clearTimeout(id); }, [st.crew, set]);
  // breathing 4-7-8
  useEffect(() => { if (st.panel !== 'calm') return; let p = 0; setPhase(0); const D = [4000, 7000, 8000]; let id: ReturnType<typeof setTimeout>;
    const step = () => { id = setTimeout(() => { p = (p + 1) % 3; setPhase(p); cue('detent'); step(); }, D[p]); }; step(); return () => clearTimeout(id); }, [st.panel, cue]);
  // demo: landing nudge appears once, 70 s after Enhanced opens
  useEffect(() => { const id = setTimeout(() => set({ nudge: true }), 70000); return () => clearTimeout(id); }, [set]);
  useEffect(() => { if (st.panel !== 'crew') { setSel([]); setDrinkOpen(false); } if (st.panel !== 'ask') { setQ(''); setRes(null); } }, [st.panel]);

  const submit = (text: string) => { if (!text.trim()) return; cue('select'); setQ(text); setRes(onAsk(text)); };
  const listen = () => {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    type SR = { lang: string; onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void; onend: () => void; start: () => void };
    const R = W.SpeechRecognition ?? W.webkitSpeechRecognition; if (!R) { flash('Voice not available in this browser · type instead'); return; }
    const r = new R(); r.lang = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', ar: 'ar-SA', zh: 'zh-CN' }[st.lang];
    r.onresult = (e) => submit(e.results[0][0].transcript); r.onend = () => setListening(false); setListening(true); r.start();
  };
  const S = (p: Omit<React.ComponentProps<typeof Sheet>, 'accent' | 'onClose' | 'rtl' | 'contrast'>) => <Sheet {...p} accent={accent} onClose={close} rtl={rtl} contrast={st.contrast} />;

  return (
    <>
      {/* extra soft keys next to Back: Ask + For you */}
      {(['ask', 'hub'] as const).map((p, i) => (
        <motion.button key={p} id={`first-plus-${p}`} aria-label={t(p)} whileTap={{ scale: 0.9 }} onPointerDown={(e) => e.stopPropagation()}
          onClick={() => { cue('tick'); onWake(); set({ panel: st.panel === p ? null : p }); }}
          className="absolute rounded-full flex items-center justify-center" style={{ left: 205 + i * 110, top: 85, width: 100, height: 100, background: st.panel === p ? accent : 'rgba(255,255,255,.07)', color: st.panel === p ? '#000' : '#fff', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.14)' }}>
          <MIcon name={p === 'ask' ? 'sparkle' : 'grid'} size={44} />
        </motion.button>
      ))}
      {/* DND: amber halo on the Call key */}
      {st.dnd && <motion.div className="absolute rounded-full pointer-events-none" style={{ left: 1226 - 130 - 8, top: 70 - 8, width: 146, height: 146, boxShadow: '0 0 0 4px hsl(35 95% 60%), 0 0 40px hsl(35 95% 55% / .6)' }} animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 3, repeat: Infinity }} />}

      {/* status rail between screen and dial */}
      <div dir={rtl ? 'rtl' : 'ltr'} className="absolute flex justify-center gap-4 pointer-events-none" style={{ left: 50, right: 50, top: 1342, height: 60 }}>
        <AnimatePresence>
          {[st.crew && { k: 'crew', icon: 'bell' as IconName, txt: `${st.crew.items.slice(0, 2).join(' + ')}${st.crew.items.length > 2 ? ` +${st.crew.items.length - 2}` : ''} · ${[t('received'), t('onWay'), t('done')][st.crew.stage]}` },
            st.together && { k: 'tog', icon: 'users' as IconName, txt: t('together') },
            st.dnd && { k: 'dnd', icon: 'moon' as IconName, txt: t('dnd') },
            st.kids && { k: 'kids', icon: 'kid' as IconName, txt: `${t('kids')} · ${kidsN}` },
            st.spa && { k: 'spa', icon: 'leaf' as IconName, txt: st.spa }].filter(Boolean).map((c) => { const x = c as { k: string; icon: IconName; txt: string }; return (
            <motion.span key={x.k} layout className="flex items-center gap-3 px-6 rounded-full text-[24px] whitespace-nowrap border border-white/15 bg-black/50 backdrop-blur" style={{ height: 56, fontSize: 24 * fs }}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <span style={{ color: x.k === 'dnd' ? 'hsl(35 95% 62%)' : accent }}><MIcon name={x.icon} size={32} /></span>{x.txt}
            </motion.span>); })}
        </AnimatePresence>
      </div>

      {/* landing weather nudge */}
      <AnimatePresence>{st.nudge && !st.panel && (
        <motion.div dir={rtl ? 'rtl' : 'ltr'} className="absolute rounded-[40px] px-12 py-10 border" onPointerDown={(e) => e.stopPropagation()}
          style={{ left: 90, right: 90, top: 260, background: 'rgba(8,12,20,.95)', borderColor: accent, boxShadow: `0 30px 80px rgba(0,0,0,.6), 0 0 60px ${accent}33` }}
          initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}>
          <div className="flex items-center gap-6">
            <span style={{ color: accent }}><MIcon name="wind" size={88} /></span>
            <div className="flex-1">
              <p className="text-[24px] uppercase tracking-[.22em]" style={{ color: accent }}>{t('landing')} · {eta}</p>
              <p className="text-[50px] font-semibold">London · 6 °C · light rain</p>
            </div>
          </div>
          <p className="text-[34px] text-white/75 mt-5 leading-snug" style={{ fontSize: 34 * fs }}>{t('jacket')}</p>
          <div className="flex gap-4 mt-8">
            <button className="px-10 py-5 rounded-full text-[30px] font-semibold text-black" style={{ background: accent }} onClick={() => { cue('select'); set({ nudge: false }); flash('👍 Reminder done'); }}>{t('done')}</button>
            <button className="px-10 py-5 rounded-full text-[30px] bg-white/10" onClick={() => { cue('tick'); set({ nudge: false, panel: 'arrival' }); }}>{t('arrival')}</button>
          </div>
        </motion.div>)}
      </AnimatePresence>

      <AnimatePresence>
        {st.panel === 'hub' && S({ title: t('hub'), icon: 'grid', children: (
          <div className="grid grid-cols-3 gap-5">
            <Tile icon="leaf" label={t('wellness')} sub={`${t('spa')} · ${t('calm')}`} accent={accent} onClick={() => set({ panel: 'wellness' })} />
            <Tile icon="heart" label={t('daily')} sub={t('mantra')} accent={accent} onClick={() => set({ panel: 'daily' })} />
            <Tile icon="kid" label={t('kids')} sub={st.kids ? t('parent') : undefined} on={st.kids} accent={accent} onClick={() => { if (!st.kids) { set({ kids: true, panel: null }); flash(`${t('kids')} · ${t('on')}`); } else flash(t('parent')); }} onHold={() => { set({ kids: false }); cue('select'); flash(`${t('kids')} · ${t('off')}`); }} />
            <Tile icon="users" label={t('shared')} sub="Seat 2K · Anna" on={st.together} accent={accent} onClick={() => set({ panel: 'together' })} />
            <Tile icon="moon" label={t('dnd')} on={st.dnd} accent={accent} onClick={() => { set({ dnd: !st.dnd }); flash(`${t('dnd')} · ${st.dnd ? t('off') : t('on')}`); }} />
            <Tile icon="bag" label={t('arrival')} sub="LHR · T2" accent={accent} onClick={() => set({ panel: 'arrival' })} />
            <Tile icon="sun" label={t('quiet')} sub="Auto · cabin night" on={st.quiet} accent={accent} onClick={() => { set({ quiet: !st.quiet }); flash(`${t('quiet')} · ${st.quiet ? t('off') : t('on')}`); }} />
            <Tile icon="eye" label={t('a11y')} accent={accent} onClick={() => set({ panel: 'a11y' })} />
            <Tile icon="lang" label={t('language')} sub={LANGS.find((l) => l.id === st.lang)?.name} accent={accent} onClick={() => set({ panel: 'lang' })} />
          </div>) })}

        {st.panel === 'wellness' && S({ title: t('wellness'), icon: 'leaf', children: (<>
          <p className="text-[26px] uppercase tracking-[.22em] text-white/45 mb-4">{t('spa')}</p>
          <div className="grid grid-cols-5 gap-4 mb-10">
            {['Rain', 'Ocean', 'Forest', 'White noise', 'Brown noise'].map((s) => (
              <button key={s} onClick={() => { cue('select'); set({ spa: st.spa === s ? null : s }); }} className="py-8 rounded-[28px] text-[28px] border" style={{ borderColor: st.spa === s ? accent : 'rgba(255,255,255,.12)', background: st.spa === s ? 'rgba(255,255,255,.1)' : 'transparent' }}>{s}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-5">
            <Tile icon="wind" label={t('calm')} sub="Breathing · noises explained · calm facts" accent={accent} onClick={() => set({ panel: 'calm' })} />
            <Tile icon="sun" label="Jet-lag coach" sub="Sleep now 2h · bright light after landing · lunch at 1 pm London" accent={accent} onClick={() => flash('Jet-lag plan added to your seat & light timers')} />
            <Tile icon="seat" label="Move & stretch" sub="4 seat stretches · every 2 h with massage" accent={accent} onClick={() => flash('Stretch reminder every 2 hours')} />
            <Tile icon="kid" label={t('kids')} sub="Safe shows, big buttons, volume cap" on={st.kids} accent={accent} onClick={() => { set({ kids: true, panel: null }); flash(`${t('kids')} · ${t('on')}`); }} />
          </div></>) })}

        {st.panel === 'calm' && S({ title: t('calm'), icon: 'wind', children: (<>
          <div className="relative mx-auto flex items-center justify-center" style={{ width: 460, height: 460 }}>
            <motion.div className="absolute rounded-full" style={{ inset: 0, background: `radial-gradient(circle, ${accent}66, transparent 70%)` }}
              animate={{ scale: phase === 0 ? 1 : phase === 1 ? 1 : 0.55 }} initial={{ scale: 0.55 }} transition={{ duration: phase === 0 ? 4 : phase === 2 ? 8 : 0.2, ease: 'easeInOut' }} />
            <motion.div className="absolute rounded-full border-4" style={{ inset: 60, borderColor: accent }} animate={{ scale: phase === 2 ? 0.7 : 1 }} transition={{ duration: phase === 2 ? 8 : 4, ease: 'easeInOut' }} />
            <div className="text-center"><p className="text-[56px] font-semibold">{[t('inhale'), t('hold'), t('exhale')][phase]}</p><p className="text-[26px] text-white/50">{['4', '7', '8'][phase]} s · {t('breathe')}</p></div>
          </div>
          <p className="text-[30px] text-center text-white/65 mt-4">{t('smooth')} · 40 min · {eta}</p>
          <p className="text-[26px] uppercase tracking-[.22em] text-white/45 mt-8 mb-2">{t('noises')}</p>
          {NOISES.map(([a, b]) => <div key={a} className="py-4 border-b border-white/10"><p className="text-[32px] font-medium">{a}</p><p className="text-[26px] text-white/55">{b}</p></div>)}
          <button className="mt-8 w-full py-7 rounded-[28px] text-[32px] border" style={{ borderColor: accent, color: accent }} onClick={() => { onCrew(['Quiet check-in']); flash('A crew member will come by quietly'); }}>{t('talkCrew')}</button></>) })}

        {st.panel === 'daily' && S({ title: t('daily'), icon: 'heart', children: (
          <div className="flex flex-col items-center text-center pt-6">
            <motion.div className="rounded-[48px] px-14 py-16 w-[760px] border" style={{ borderColor: accent, background: `linear-gradient(160deg, ${accent}33, transparent)` }}
              initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.8 }}>
              <span style={{ color: accent }}><MIcon name="sun" size={110} w={1.2} /></span>
              <p className="text-[64px] font-semibold mt-6">{card.title}</p>
              <p className="text-[34px] text-white/75 mt-5 leading-snug">{card.body}</p>
            </motion.div>
            <p className="text-[26px] uppercase tracking-[.22em] text-white/45 mt-12">{t('mantra')}</p>
            <p className="text-[46px] italic mt-3 px-10" style={{ color: accent }}>“{mantra}”</p>
          </div>) })}

        {st.panel === 'together' && S({ title: t('shared'), icon: 'users', children: (
          <div className="text-center pt-10">
            <div className="flex justify-center gap-10 items-center">
              {['You · 1K', 'Anna · 2K'].map((n) => <div key={n} className="w-[220px] h-[220px] rounded-full flex items-center justify-center text-[32px] border-2" style={{ borderColor: accent }}>{n}</div>)}
            </div>
            <p className="text-[34px] text-white/70 mt-10 px-16">Start the same film at the same moment on both screens. Pause, skip and volume stay in sync; each of you keeps your own headphones.</p>
            <button className="mt-12 px-16 py-7 rounded-full text-[36px] font-semibold text-black" style={{ background: accent }}
              onClick={() => { cue('bridge'); set({ together: !st.together, panel: null }); flash(st.together ? 'Watching on your own' : 'Invite accepted · in sync with 2K'); }}>{st.together ? 'Stop watching together' : 'Invite seat 2K'}</button>
          </div>) })}

        {st.panel === 'arrival' && S({ title: t('arrival'), icon: 'bag', children: (<>
          {ARRIVAL.map(([i, a, b]) => (
            <div key={a} className="flex items-center gap-6 py-6 border-b border-white/10"><span style={{ color: accent }}><MIcon name={i} size={60} /></span>
              <div><p className="text-[36px] font-semibold">{a}</p><p className="text-[28px] text-white/55">{b}</p></div></div>))}
          <button className="mt-8 px-12 py-6 rounded-full text-[30px] bg-white/10" onClick={() => set({ nudge: true, panel: null })}>Preview landing reminder</button></>) })}

        {st.panel === 'a11y' && S({ title: t('a11y'), icon: 'eye', children: (<>
          <Row label={t('large')} on={st.large} accent={accent} onClick={() => set({ large: !st.large })} />
          <Row label={t('contrast')} on={st.contrast} accent={accent} onClick={() => set({ contrast: !st.contrast })} />
          <Row label={t('motion')} on={st.motion} accent={accent} onClick={() => set({ motion: !st.motion })} />
          <Row label={t('speak')} on={st.speak} accent={accent} onClick={() => set({ speak: !st.speak })} />
          <p className="text-[26px] text-white/45 mt-8">Every glass key also clicks and buzzes, so the handset works without looking.</p></>) })}

        {st.panel === 'lang' && S({ title: t('language'), icon: 'lang', children: (
          <div className="grid grid-cols-2 gap-5">
            {LANGS.map((l) => <button key={l.id} onClick={() => { cue('select'); set({ lang: l.id, panel: null }); }} className="py-10 rounded-[32px] text-[44px] border" style={{ borderColor: st.lang === l.id ? accent : 'rgba(255,255,255,.12)', background: st.lang === l.id ? 'rgba(255,255,255,.1)' : 'transparent' }}>{l.name}</button>)}
          </div>) })}

        {st.panel === 'crew' && S({ title: t('crew'), icon: 'bell', children: (<>
          <p className="text-[28px] text-white/50 mb-6">{t('crewHint')}</p>
          <div className="grid grid-cols-3 gap-4">
            {CREW.map((k) => { const on = sel.includes(t(k)); return (
              <button key={k} onClick={() => { cue('tick'); setSel((s) => (on ? s.filter((x) => x !== t(k)) : [...s, t(k)])); }} className="py-8 px-5 rounded-[28px] text-[30px] border leading-tight" style={{ borderColor: on ? accent : 'rgba(255,255,255,.12)', background: on ? 'rgba(255,255,255,.1)' : 'transparent' }}>{t(k)}</button>); })}
            <button onClick={() => { cue('tick'); setDrinkOpen((x) => !x); }} className="py-8 px-5 rounded-[28px] text-[30px] border" style={{ borderColor: accent, color: accent }}>{t('drink')} ›</button>
          </div>
          <AnimatePresence>{drinkOpen && (
            <motion.div className="grid grid-cols-3 gap-4 mt-5" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              {DRINKS.map((d) => { const n = sel.filter((x) => x === d).length; return (
                <button key={d} onClick={() => { cue('tick'); setSel((s) => [...s, d]); }} onContextMenu={(e) => { e.preventDefault(); setSel((s) => { const i = s.indexOf(d); return i < 0 ? s : [...s.slice(0, i), ...s.slice(i + 1)]; }); }}
                  className="py-6 rounded-[28px] text-[28px] bg-white/5 border border-white/10">{d}{n ? <b style={{ color: accent }}> ×{n}</b> : ''}</button>); })}
            </motion.div>)}</AnimatePresence>
          <button disabled={!sel.length} className="mt-8 w-full py-8 rounded-[32px] text-[38px] font-semibold text-black disabled:opacity-30" style={{ background: accent }}
            onClick={() => { cue('call'); onCrew(sel); close(); }}>{t('crewSend')}{sel.length ? ` · ${sel.length}` : ''}</button></>) })}

        {st.panel === 'ask' && S({ title: t('ask'), icon: 'sparkle', children: (<>
          <form onSubmit={(e) => { e.preventDefault(); submit(q); }} className="flex gap-4">
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('askHint')} dir="auto"
              className="flex-1 rounded-full px-10 py-6 text-[36px] bg-white/8 border border-white/15 outline-none focus:border-white/40" />
            <button type="button" onClick={listen} aria-label="Speak" className="w-[104px] h-[104px] rounded-full flex items-center justify-center" style={{ background: listening ? accent : 'rgba(255,255,255,.1)', color: listening ? '#000' : '#fff' }}><MIcon name="mic" size={52} /></button>
          </form>
          <AnimatePresence mode="wait">{res ? (
            <motion.div key={q} className="mt-8 rounded-[32px] p-8 border border-white/12 bg-white/5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              {res.lines.map((l, i) => <p key={i} className="text-[34px] py-2 flex gap-4"><span style={{ color: accent }}>✓</span>{l}</p>)}
              {res.undo && <button className="mt-4 px-10 py-4 rounded-full text-[28px] bg-white/10" onClick={() => { res.undo?.(); cue('tick'); setRes({ lines: ['Undone'] }); }}>Undo</button>}
            </motion.div>) : null}</AnimatePresence>
          <p className="text-[24px] uppercase tracking-[.22em] text-white/40 mt-10 mb-4">{t('try')}</p>
          <div className="flex flex-wrap gap-3">
            {SUGGEST.filter((s) => !q || s.toLowerCase().includes(q.toLowerCase().slice(0, 3))).slice(0, 12).map((s) => (
              <button key={s} onClick={() => submit(s)} className="px-7 py-4 rounded-full text-[28px] bg-white/6 border border-white/12">{s}</button>))}
          </div></>) })}
      </AnimatePresence>
    </>
  );
}
