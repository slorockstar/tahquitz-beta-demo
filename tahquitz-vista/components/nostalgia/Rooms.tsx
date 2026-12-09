'use client';
// The interior "rooms" of the Nostalgia handset, all built from the same paper tiles as the Flight bento:
//  • Shelf      — records / pictures as crooked sleeves & cassette boxes, with a clay hi-fi or clay TV on top
//  • Player     — clay turntable (your sleeve becomes the label, spinning) or clay TV (the picture plays on it)
//  • PaperLight — a bakelite wall switch + a pull-cord dimmer, and a paper sconce that glows
//  • PaperSeat  — a paper-doll seat held together with brass split pins; drag the backrest or pick a pose
//  • TagMenu    — luggage tags on a string; hold one for its shortcuts
//  • Deutsch    — Deutschstunde: flashcards of untranslatable words + a little quiz (five right earns a pin)
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import s from './nostalgia.module.css';
import type { CrateItem } from '@/components/basic/Crate';
import { type NP, durOf } from '@/components/basic/NowPlaying';
import { IMG } from './Extras';

const buzz = (p: number | number[] = 8) => { try { navigator.vibrate?.(p as any); } catch {} };
const mmss = (t: number) => { const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = Math.floor(t % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const ROT = [-2.2, 1.4, -0.8, 2, -1.6, 0.9, 1.8, -1.2];

/* ---------------- shelf ---------------- */
export function Shelf({ items, kind, nowId, playing, onPlay, onOpen }: { items: CrateItem[]; kind: 'Music' | 'Movies'; nowId?: string; playing: boolean; onPlay: (i: number) => void; onOpen: () => void }) {
  const music = kind === 'Music';
  const [peek, setPeek] = useState<number | null>(null);
  return (
    <div className={s.bento}>
      <header className={`${s.tile} ${s.hello}`} style={{ ['--rot' as any]: '-1deg' }}>
        <span className={s.hand}>{music ? 'the hi-fi in the upper deck lounge' : 'the Saturday-night picture house'}</span>
        <h2>{music ? 'Records' : 'Pictures'}</h2>
        <span className={s.kicker}>{music ? `${items.length} long-players · lossless · no skips` : `${items.length} pictures · on tape, as nature intended`}</span>
      </header>
      <button className={`${s.tile} ${s.claySet}`} style={{ ['--rot' as any]: '.8deg' }} onPointerDown={e => e.stopPropagation()} onClick={() => (nowId ? onOpen() : onPlay(0))}>
        <img src={IMG(music ? 'clay_turntable.jpg' : 'clay_tv.jpg')} alt={music ? 'A clay hi-fi turntable' : 'A clay television set'} />
        <span className={s.claySetTag}>{nowId ? (playing ? '▶ now on — open' : '❚❚ paused — open') : music ? 'drop the needle' : 'switch it on'}</span>
      </button>
      {items.map((it, i) => (
        <button key={it.id} className={`${s.tile} ${music ? s.sleeve : s.tape} ${i % 5 === 0 ? s.big : ''} ${nowId === it.id ? s.isNow : ''}`}
          style={{ ['--rot' as any]: ROT[i % ROT.length] + 'deg', animationDelay: `${(i % 6) * 60}ms` }}
          onPointerDown={e => e.stopPropagation()} onClick={() => { buzz(12); onPlay(i); }}>
          <img src={it.art} alt="" loading="lazy" />
          {!music && <i className={s.tapeSpine}>{it.title}</i>}
          <span className={s.sleeveTxt}><b>{it.title}</b><em>{it.sub}</em></span>
          <span role="button" aria-label="Notes" className={s.info} onClick={e => { e.stopPropagation(); buzz(); setPeek(i); }}>i</span>
        </button>
      ))}
      {peek != null && typeof document !== 'undefined' && document.getElementById('nost-screen') && createPortal((() => { const it = items[peek]; return (
        <div className={s.modal} onPointerDown={e => e.stopPropagation()} onClick={() => setPeek(null)}>
          <div className={`${s.tile} ${s.notes}`} style={{ ['--rot' as any]: '-1deg' }} onClick={e => e.stopPropagation()}>
            <img src={it.art} alt="" className={music ? s.notesArt : s.notesPoster} />
            <span className={s.label}>{music ? 'liner notes' : 'from the programme'}</span>
            <h3>{it.title}</h3>
            <p className={s.kicker}>{it.sub} · {it.tags.join(' · ')}</p>
            <dl>{it.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <p className={s.notesBody}>{it.notes[0]}</p>
            <div className={s.row}>
              <button className={s.ink} onClick={() => { onPlay(peek); setPeek(null); }}>{music ? 'Put it on' : 'Roll the picture'}</button>
              <button className={s.paperBtn} onClick={() => setPeek(null)}>Back on the shelf</button>
            </div>
          </div>
        </div>); })(), document.getElementById('nost-screen')!)}
    </div>
  );
}

/* ---------------- player ---------------- */
const ACTS = [['Setup', 0], ['The turn', 0.25], ['Midpoint', 0.5], ['Climax', 0.8], ['Credits', 0.95]] as const;
export function Player({ np, setNp, vol, setVol }: { np: NP | null; setNp: (f: (n: NP | null) => NP | null) => void; vol: number; setVol: (v: number) => void }) {
  if (!np) return null;
  const it = np.list[np.i]; const d = durOf(np); const music = np.kind === 'Music'; const f = np.t / d;
  const ctl = (
    <div className={s.ctl}>
      <button className={s.paperBtn} onClick={() => setNp(n => n && (music ? { ...n, i: (n.i - 1 + n.list.length) % n.list.length, t: 0 } : { ...n, t: Math.max(0, n.t - 30) }))}>{music ? '⏮' : '−30'}</button>
      <button className={s.ink} onClick={() => { buzz(); setNp(n => n && { ...n, playing: !n.playing }); }}>{np.playing ? '❚❚' : '▶'}</button>
      <button className={s.paperBtn} onClick={() => setNp(n => n && (music ? { ...n, i: (n.i + 1) % n.list.length, t: 0 } : { ...n, t: n.t + 30 }))}>{music ? '⏭' : '+30'}</button>
    </div>
  );
  if (!np.open) return (
    <button className={s.mini} onPointerDown={e => e.stopPropagation()} onClick={() => setNp(n => n && { ...n, open: true })}>
      <img src={it.art} alt="" className={np.playing ? s.miniSpin : ''} style={{ borderRadius: music ? '50%' : 4 }} />
      <span><b>{it.title}</b><em>{music ? 'on the hi-fi' : 'on the telly'} · {mmss(np.t)}</em></span>
      <i>{np.playing ? '❚❚' : '▶'}</i>
    </button>
  );
  return (
    <div className={s.player} onPointerDown={e => e.stopPropagation()}>
      <button className={s.fold} onClick={() => setNp(n => n && { ...n, open: false })}>↓ fold away</button>
      <div className={`${s.tile} ${s.stage}`} style={{ ['--rot' as any]: '-.6deg' }}>
        <img src={IMG(music ? 'clay_turntable.jpg' : 'clay_tv.jpg')} alt="" />
        {music ? (
          <span className={s.labelWrap}><span className={`${s.vinylLabel} ${np.playing ? s.spin : ''}`} style={{ backgroundImage: `url("${it.art}")` }} /></span>
        ) : (
          <span className={`${s.tvScreen} ${np.playing ? s.tvOn : ''}`} style={{ backgroundImage: `url("${it.art}")` }} />
        )}
      </div>
      <div className={`${s.tile} ${s.npCard}`} style={{ ['--rot' as any]: '.8deg' }}>
        <span className={s.label}>{music ? 'now on the hi-fi' : 'now showing'}</span>
        <h3>{it.title}</h3>
        <p className={s.kicker}>{it.sub}</p>
        <div className={s.scrub} onPointerDown={e => { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); setNp(n => n && { ...n, t: Math.round(((e.clientX - r.left) / r.width) * d) }); }}
          onPointerMove={e => { if (!e.buttons) return; const r = e.currentTarget.getBoundingClientRect(); setNp(n => n && { ...n, t: Math.max(0, Math.min(d - 1, Math.round(((e.clientX - r.left) / r.width) * d))) }); }}>
          <svg viewBox="0 0 300 30" preserveAspectRatio="none"><path d="M2 18 C 60 12, 120 22, 180 15 S 260 19, 298 14" className={s.scrubLine} /><path d="M2 18 C 60 12, 120 22, 180 15 S 260 19, 298 14" pathLength={1} className={s.scrubDone} style={{ strokeDasharray: `${f} 1` }} /></svg>
          {!music && ACTS.map(([n, x]) => <i key={n} className={s.act} style={{ left: `${x * 100}%` }}>{n}</i>)}
          <span className={s.knobPlane} style={{ left: `${f * 100}%` }}>✈</span>
        </div>
        <div className={s.times}><span>{mmss(np.t)}</span><span>−{mmss(d - np.t)}</span></div>
        {ctl}
        <label className={s.vol}><span className={s.hand}>volume</span><input type="range" min={0} max={1} step={0.05} value={vol} onChange={e => setVol(+e.target.value)} /></label>
      </div>
    </div>
  );
}

/* ---------------- paper light ---------------- */
export function PaperLight({ lvl, setLvl, warmth, setWarmth }: { lvl: number; setLvl: (v: number) => void; warmth: 'Warm' | 'Neutral' | 'Cool'; setWarmth: (w: 'Warm' | 'Neutral' | 'Cool') => void }) {
  const cord = useRef<{ y: number; v: number } | null>(null);
  const [pull, setPull] = useState(0);
  const glow = warmth === 'Cool' ? '#cfe6ff' : warmth === 'Neutral' ? '#fff1c9' : '#ffc46b';
  const on = lvl > 0.01;
  return (
    <div className={s.bento}>
      <header className={`${s.tile} ${s.hello}`} style={{ ['--rot' as any]: '-1deg' }}>
        <span className={s.hand}>the reading lamp over 1A</span>
        <h2>{on ? `${Math.round(lvl * 100)}%` : 'Lights out'}</h2>
        <span className={s.kicker}>flick the switch · pull the cord to dim</span>
      </header>
      <section className={`${s.tile} ${s.lampTile}`} style={{ ['--rot' as any]: '.6deg', ['--glow' as any]: glow, ['--lvl' as any]: lvl }}>
        <span className={s.lampGlow} />
        <svg viewBox="0 0 200 170" className={s.sconce}>
          <path d="M100 0 V40" className={s.wire} />
          <path d="M60 40 H140 L160 90 H40 Z" className={s.shade} />
          <ellipse cx="100" cy="92" rx="22" ry="8" className={s.bulb} style={{ opacity: 0.25 + lvl * 0.75 }} />
        </svg>
        <div className={s.cordWrap}
          onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); cord.current = { y: e.clientY, v: lvl }; }}
          onPointerMove={e => { if (!cord.current) return; const dy = Math.max(0, Math.min(90, e.clientY - cord.current.y)); setPull(dy); if (dy > 6) setLvl(Math.max(0, Math.round((cord.current.v - (dy - 6) / 84) * 20) / 20)); }}
          onPointerUp={() => { if (pull < 6 && cord.current) { setLvl(lvl > 0.01 ? 0 : 0.7); buzz(10); } cord.current = null; setPull(0); }}>
          <span className={s.cord} style={{ height: 70 + pull }} /><span className={s.tassel} style={{ translate: `0 ${pull}px` }} />
        </div>
      </section>
      <button className={`${s.tile} ${s.switchTile}`} style={{ ['--rot' as any]: '-1.8deg' }} onPointerDown={e => e.stopPropagation()} onClick={() => { setLvl(on ? 0 : 0.7); buzz([12, 30, 6]); }} aria-pressed={on}>
        <span className={s.plate}><span className={s.screw} /><span className={`${s.rocker} ${on ? s.rockerOn : ''}`} /><span className={s.screw} /></span>
        <span className={s.hand}>{on ? 'an' : 'aus'}</span>
      </button>
      <section className={`${s.tile} ${s.swatches}`} style={{ ['--rot' as any]: '1.4deg' }}>
        <span className={s.label}>colour of the light</span>
        <div className={s.row}>
          {(['Warm', 'Neutral', 'Cool'] as const).map(w => (
            <button key={w} id={`light-${w.toLowerCase()}`} className={`${s.swatch} ${warmth === w ? s.swatchOn : ''}`} style={{ ['--c' as any]: w === 'Cool' ? '#cfe6ff' : w === 'Neutral' ? '#fff1c9' : '#ffc46b' }} onPointerDown={e => e.stopPropagation()} onClick={() => { setWarmth(w); buzz(); }}>
              <i /><span>{w === 'Warm' ? 'Candle' : w === 'Neutral' ? 'Linen' : 'Moon'}</span>
            </button>
          ))}
        </div>
      </section>
      <section className={`${s.tile} ${s.scenes}`} style={{ ['--rot' as any]: '-.8deg' }}>
        <span className={s.label}>for the occasion</span>
        <div className={s.row}>
          {([['Reading', 0.85], ['Dinner', 0.55], ['Nightcap', 0.3], ['Off', 0]] as const).map(([n, v]) => (
            <button key={n} id={`scene-${n.toLowerCase()}`} className={`${s.paperBtn} ${Math.abs(lvl - v) < 0.01 ? s.paperOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setLvl(v); buzz(); }}>{n}</button>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------------- paper-doll seat ---------------- */
const POSES: Record<string, { b: number; l: number; n: string }> = {
  'Take-off': { b: 8, l: 0, n: 'Upright' }, Dine: { b: 18, l: 20, n: 'Dinner' }, Relax: { b: 40, l: 55, n: 'Lounge' }, Bed: { b: 88, l: 90, n: 'Flat bed' },
};
export function PaperSeat({ preset, setPreset, massage }: { preset?: string; setPreset: (p: string) => void; massage: boolean }) {
  const [pose, setPose] = useState(POSES[preset ?? 'Relax'] ?? POSES.Relax);
  const drag = useRef<number | null>(null);
  useEffect(() => { if (preset && POSES[preset]) setPose(POSES[preset]); }, [preset]);
  const hip = { x: 120, y: 150 }, knee = { x: 210, y: 150 };
  return (
    <div className={s.bento}>
      <header className={`${s.tile} ${s.hello}`} style={{ ['--rot' as any]: '-1deg' }}>
        <span className={s.hand}>seat 1A · it goes all the way flat</span>
        <h2>{Object.values(POSES).find(p => p.b === pose.b)?.n ?? `${Math.round(pose.b)}° recline`}</h2>
        <span className={s.kicker}>drag the backrest · or choose below</span>
      </header>
      <section className={`${s.tile} ${s.dollTile} ${massage ? s.massage : ''}`} style={{ ['--rot' as any]: '.7deg' }}
        onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); drag.current = e.clientY; }}
        onPointerMove={e => { if (drag.current == null) return; const dy = e.clientY - drag.current; drag.current = e.clientY; setPose(p => ({ b: Math.max(5, Math.min(90, p.b + dy * 0.6)), l: Math.max(0, Math.min(90, p.l + dy * 0.6)), n: '' })); }}
        onPointerUp={() => { drag.current = null; buzz(6); }}>
        <svg viewBox="0 0 320 230" className={s.doll}>
          <path d="M20 205 H300" className={s.floorLine} />
          <rect x="105" y="160" width="120" height="45" rx="6" className={s.dollBase} />
          <rect x={hip.x - 6} y={hip.y - 10} width={knee.x - hip.x + 12} height="22" rx="8" className={s.dollPart} />
          <g className={s.limb} style={{ transform: `rotate(${-pose.b}deg)`, transformOrigin: `${hip.x}px ${hip.y}px` }}>
            <rect x={hip.x - 12} y={hip.y - 130} width="22" height="134" rx="9" className={s.dollPart} />
            <rect x={hip.x - 16} y={hip.y - 150} width="30" height="26" rx="10" className={s.dollPillow} />
          </g>
          <g className={s.limb} style={{ transform: `rotate(${-pose.l}deg)`, transformOrigin: `${knee.x}px ${knee.y}px` }}>
            <rect x={knee.x - 10} y={knee.y - 4} width="20" height="70" rx="8" className={s.dollPart} />
          </g>
          <circle cx={hip.x} cy={hip.y} r="5" className={s.brad} /><circle cx={knee.x} cy={knee.y} r="5" className={s.brad} />
          <text x="240" y="40" className={s.dollNote}>split pins, brass</text>
        </svg>
      </section>
      {Object.entries(POSES).map(([k, p], i) => (
        <button key={k} className={`${s.tile} ${s.poseTile} ${pose.b === p.b ? s.poseOn : ''}`} style={{ ['--rot' as any]: ROT[i] + 'deg' }} onPointerDown={e => e.stopPropagation()} onClick={() => { setPreset(k); setPose(p); buzz(10); }}>
          <svg viewBox="0 0 60 40"><path d={`M12 30 L28 30 L${28 + 18 * Math.cos((-p.l + 90) * Math.PI / 180)} ${30 + 18 * Math.sin((-p.l + 90) * Math.PI / 180)} M12 30 L${12 - 22 * Math.sin(p.b * Math.PI / 180)} ${30 - 22 * Math.cos(p.b * Math.PI / 180)}`} /></svg>
          <b>{p.n}</b>
        </button>
      ))}
    </div>
  );
}

/* ---------------- luggage-tag menu ---------------- */
const SHORT: Record<string, [string, string][]> = {
  Journey: [['crew', 'Call the crew'], ['calm', 'Good night'], ['arrival', 'Arrival'], ['mute', 'Mute']],
  Music: [['pause', 'Play / pause'], ['skip', 'Next record'], ['player', 'Open the hi-fi'], ['mute', 'Mute']],
  Movies: [['pause', 'Play / pause'], ['skip15', '+15 s'], ['subs', 'Subtitles'], ['player', 'Open the telly']],
  Deutsch: [['quiz', 'Quiz me'], ['crew', 'Ask the crew']],
  Light: [['read', 'Reading'], ['dim', 'Nightcap'], ['lightoff', 'Lights out']],
  Seat: [['Bed', 'Flat bed'], ['Relax', 'Lounge'], ['Take-off', 'Upright'], ['massage', 'Massage']],
};
export function TagMenu<T extends string>({ items, labels, current, onGo, onShortcut }: { items: T[]; labels: Record<T, string>; current: T; onGo: (t: T, x?: number, y?: number) => void; onShortcut: (id: string) => void }) {
  const [open, setOpen] = useState<T | null>(null);
  const hold = useRef<{ t: any; long: boolean } | null>(null);
  return (
    <nav className={s.tags} onPointerDown={e => e.stopPropagation()} aria-label="Screens">
      <svg className={s.string} viewBox="0 0 400 30" preserveAspectRatio="none"><path d="M0 6 Q 200 26 400 6" /></svg>
      {items.map((t, i) => (
        <button key={t} id={`tag-${t.toLowerCase()}`} className={`${s.tag} ${current === t ? s.tagOn : ''}`} style={{ ['--r' as any]: `${(i - (items.length - 1) / 2) * 4 + (i % 2 ? 2 : -2)}deg` }}
          onPointerDown={() => { hold.current = { long: false, t: setTimeout(() => { if (hold.current) { hold.current.long = true; setOpen(t); buzz([8, 30, 14]); } }, 480) }; }}
          onPointerUp={e => { const h = hold.current; hold.current = null; if (!h) return; clearTimeout(h.t); if (!h.long) { setOpen(null); onGo(t, e.clientX, e.clientY); } }}
          onPointerLeave={() => { if (hold.current) clearTimeout(hold.current.t); }}>
          <i className={s.tagEyelet} /><span>{labels[t]}</span>
        </button>
      ))}
      {open && (
        <div className={s.slips} onClick={() => setOpen(null)}>
          {(SHORT[open] ?? []).map(([id, n], i) => (
            <button key={id} className={s.slip} style={{ ['--r' as any]: `${(i % 2 ? 1 : -1) * (1 + i)}deg`, animationDelay: `${i * 50}ms` }} onClick={e => { e.stopPropagation(); setOpen(null); onShortcut(id); buzz(); }}>{n}</button>
          ))}
        </div>
      )}
    </nav>
  );
}

/* ---------------- Deutschstunde ---------------- */
const WORDS: { de: string; say: string; en: string; use: string }[] = [
  { de: 'Fernweh', say: 'FAIRN-vay', en: 'An ache for faraway places — homesickness in reverse.', use: 'Seat 1A cures it. Temporarily.' },
  { de: 'Feierabend', say: 'FY-er-ah-bent', en: 'The moment the working day ends and life resumes.', use: 'Declared at cruising altitude.' },
  { de: 'Gemütlichkeit', say: 'geh-MÜT-lish-kite', en: 'Warm, unhurried cosiness, ideally with company.', use: 'Blanket, Riesling, window shade half down.' },
  { de: 'Kummerspeck', say: 'KOOM-er-shpeck', en: '“Grief bacon” — weight gained by comfort eating.', use: 'See also: the cheese trolley.' },
  { de: 'Schnapsidee', say: 'SHNAPS-ee-day', en: 'A plan that only made sense after the schnapps.', use: 'Buying the vintage 727 on eBay at 2 a.m.' },
  { de: 'Torschlusspanik', say: 'TOR-shloos-pah-nik', en: '“Gate-closing panic” — fear that time is running out.', use: 'Also: boarding in Frankfurt.' },
  { de: 'Fingerspitzengefühl', say: 'FING-er-shpits-en-geh-fühl', en: 'Fingertip feeling — instinctive tact.', use: 'What the purser has in abundance.' },
  { de: 'Ohrwurm', say: 'OR-voorm', en: 'An earworm; a tune you cannot shake.', use: 'Usually whatever was on the hi-fi.' },
  { de: 'Noch ein Glas, bitte.', say: 'nokh ine glahs, BIT-uh', en: 'Another glass, please.', use: 'The most useful sentence in German.' },
  { de: 'Wo ist die Lounge?', say: 'voh ist dee lounge', en: 'Where is the lounge?', use: 'Terminal 1, past the Senator desk.' },
];
export function Deutsch({ onEarn, quizNow }: { onEarn: () => void; quizNow: number }) {
  const [mode, setMode] = useState<'cards' | 'quiz'>('cards');
  const [flip, setFlip] = useState<number | null>(null);
  const [q, setQ] = useState(() => ({ i: 0, opts: [0, 1, 2], pick: -1 }));
  const [score, setScore] = useState(0);
  const newQ = () => { const i = Math.floor(Math.random() * WORDS.length); const o = new Set([i]); while (o.size < 3) o.add(Math.floor(Math.random() * WORDS.length)); setQ({ i, opts: [...o].sort(() => Math.random() - 0.5), pick: -1 }); };
  useEffect(() => { if (quizNow) { setMode('quiz'); newQ(); } }, [quizNow]);
  useEffect(() => { if (score >= 5) onEarn(); }, [score]); // eslint-disable-line
  return (
    <div className={s.bento}>
      <header className={`${s.tile} ${s.hello}`} style={{ ['--rot' as any]: '-1deg' }}>
        <span className={s.hand}>Deutschstunde · with the purser</span>
        <h2>Ein bisschen Deutsch</h2>
        <span className={s.kicker}>words worth the flight · five right earns the Sprachdiplom</span>
      </header>
      <div className={`${s.tile} ${s.hello} ${s.row}`}>
        <button className={`${s.paperBtn} ${mode === 'cards' ? s.paperOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => setMode('cards')}>Flashcards</button>
        <button className={`${s.paperBtn} ${mode === 'quiz' ? s.paperOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setMode('quiz'); newQ(); }}>Quiz me</button>
        <span className={s.score}>{'★'.repeat(Math.min(5, score))}{'☆'.repeat(Math.max(0, 5 - score))}</span>
      </div>
      {mode === 'cards' ? WORDS.map((w, i) => (
        <button key={w.de} className={`${s.tile} ${s.card} ${i % 3 === 0 ? s.big : ''} ${flip === i ? s.cardFlip : ''}`} style={{ ['--rot' as any]: ROT[i % ROT.length] + 'deg' }} onPointerDown={e => e.stopPropagation()} onClick={() => { setFlip(f => (f === i ? null : i)); buzz(); }}>
          <span className={s.cardFront}><b>{w.de}</b><i>{w.say}</i></span>
          <span className={s.cardBack}><b>{w.en}</b><span className={s.hand}>{w.use}</span></span>
        </button>
      )) : (
        <section className={`${s.tile} ${s.quiz}`} style={{ ['--rot' as any]: '.6deg' }}>
          <span className={s.label}>what does it mean?</span>
          <h3>{WORDS[q.i].de}</h3><i className={s.kicker}>{WORDS[q.i].say}</i>
          {q.opts.map(o => (
            <button key={o} className={`${s.paperBtn} ${s.opt} ${q.pick >= 0 && o === q.i ? s.right : ''} ${q.pick === o && o !== q.i ? s.wrong : ''}`} onPointerDown={e => e.stopPropagation()}
              onClick={() => { if (q.pick >= 0) return; setQ(x => ({ ...x, pick: o })); if (o === q.i) { setScore(v => v + 1); buzz([10, 30, 10]); } else buzz(30); setTimeout(newQ, 1300); }}>
              {WORDS[o].en}
            </button>
          ))}
          {q.pick >= 0 && <p className={s.hand}>{q.pick === q.i ? 'Sehr gut, Herr Kovach.' : `Fast — it’s “${WORDS[q.i].en.toLowerCase()}”`}</p>}
        </section>
      )}
    </div>
  );
}
