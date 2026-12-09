'use client';
// Nostalgia handset — a 1970s Lufthansa First Class seat-pocket, for a guest who remembers it first-hand.
// Every room is built from the same crooked paper tiles: Flight (bento), Records & Pictures (clay hi-fi / clay telly),
// Deutschstunde, the reading lamp (bakelite switch + pull cord) and a paper-doll seat. Navigation is a string of luggage tags.
import { useCallback, useEffect, useRef, useState } from 'react';
import n from './nostalgia.module.css';
import { fmtMins, fmtSecs } from '@/components/dashboard/firstLibrary';
import { B_ALBUMS as ALBUMS, B_FILMS as FILMS } from '@/components/basic/basicLibrary';
import type { CrateItem } from '@/components/basic/Crate';
import { type NP, durOf } from '@/components/basic/NowPlaying';
import FlightBento from './FlightBento';
import { Loader, ClaySaver, Stickers, PinToast, usePins, useWarp } from './Extras';
import { Shelf, Player, PaperLight, PaperSeat, TagMenu, Deutsch } from './Rooms';

type Screen = 'Journey' | 'Music' | 'Movies' | 'Deutsch' | 'Light' | 'Seat';
const SCREENS: Screen[] = ['Journey', 'Music', 'Movies', 'Deutsch', 'Light', 'Seat'];
const LABELS: Record<Screen, string> = { Journey: 'Flight', Music: 'Records', Movies: 'Pictures', Deutsch: 'Deutsch', Light: 'Lamp', Seat: 'Seat' };
const buzz = (p: number | number[] = 8) => { try { navigator.vibrate?.(p as any); } catch {} };

const TOTAL = 520, KM = 6200;
const MOMENTS = [
  { t: 0.16, label: 'Dinner', detail: ['Seared sea bass, saffron risotto', 'Braised short rib, root vegetables', 'Wild mushroom tart'] },
  { t: 0.44, label: 'The cheese trolley', detail: ['Allgäuer Bergkäse, Époisses, Stilton', 'A glass of 1998 Riesling Auslese'] },
  { t: 0.62, label: 'Lights down', detail: ['Cabin dims, shades lower', 'The crew stay quiet unless you ring'] },
  { t: 0.86, label: 'Breakfast', detail: ['Warm Brezel & butter', 'Eggs Florentine', 'Filter coffee, properly hot'] },
];
const BELOW: [number, string][] = [[0, 'Germany'], [0.08, 'Belgium'], [0.13, 'the Channel'], [0.19, 'Ireland'], [0.28, 'the North Atlantic'], [0.5, 'south of Greenland'], [0.64, 'the Labrador Sea'], [0.77, 'Newfoundland'], [0.87, 'Nova Scotia'], [0.95, 'Long Island']];
const belowAt = (p: number) => [...BELOW].reverse().find(b => p >= b[0])![1];
const localAt = (p: number) => { const lon = 8.57 + (-73.78 - 8.57) * p; const d = new Date(Date.now() + (lon / 15) * 3600e3); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

export default function HandsetNostalgia() {
  const { pins, fresh, earn } = usePins();
  const [progress, setProgress] = useState(0.42);
  const LEFT = Math.round(TOTAL * (1 - progress));
  const [screen, setScreen] = useState<Screen>('Journey');
  const [wave, setWave] = useState<{ x: number; y: number; key: number } | null>(null);
  const [scrollY, setScrollY] = useState(0);
  const [np, setNp] = useState<NP | null>(null);
  const [vol, setVol] = useState(0.6);
  const [lightLvl, setLightLvl] = useState(0.6);
  const [warmth, setWarmth] = useState<'Warm' | 'Neutral' | 'Cool'>('Warm');
  const [seatPreset, setSeatPreset] = useState<string | undefined>(undefined);
  const [massage, setMassage] = useState(false);
  const [crew, setCrew] = useState(false);
  const [calm, setCalm] = useState(false);
  const [wake, setWake] = useState<null | 'rise' | 'chosen'>(null);
  const [breakfast, setBreakfast] = useState('');
  const [arrived, setArrived] = useState(false);
  const [bumpy, setBumpy] = useState(false);
  const [demo, setDemo] = useState(false);
  const [quizNow, setQuizNow] = useState(0);
  const [hint, setHint] = useState<{ k: number; m: string } | null>(null);
  const [plain, setPlain] = useState(false);
  useEffect(() => { setPlain(localStorage.getItem('nostPlain') === '1'); }, []);
  const togglePlain = () => { setPlain(p => { localStorage.setItem('nostPlain', p ? '0' : '1'); return !p; }); buzz([8, 30, 8]); };
  const say = (m: string) => { const k = Date.now(); setHint({ k, m }); setTimeout(() => setHint(h => (h?.k === k ? null : h)), 1800); };
  const screenRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const toItems = (k: 'Music' | 'Movies'): CrateItem[] => k === 'Music'
    ? ALBUMS.map(a => ({ id: a.id, art: a.art, title: a.title, sub: `${a.artist} · ${a.year}`, tags: [a.genre, a.label], facts: [['Artist', a.artist], ['Label', a.label], ['Released', String(a.year)], ['Length', fmtSecs(a.tracks.reduce((t, x) => t + x.secs, 0))]], notes: [`${a.tracks.length} tracks on ${a.label}. Side A first, as intended.`], cta: 'Play' }))
    : FILMS.map(f => ({ id: f.id, art: f.art, title: f.title, sub: `${f.director} · ${f.year}`, tags: [f.rating, f.genre, fmtMins(f.mins)], facts: [['Director', f.director], ['Runtime', fmtMins(f.mins)], ['Fits the flight', f.mins < LEFT - 40 ? `ends ${fmtMins(LEFT - f.mins)} before landing` : 'longer than time left']], notes: [f.synopsis], cta: 'Watch' }));

  const go = useCallback((to: Screen, cx?: number, cy?: number) => {
    setNp(x => (x?.open ? { ...x, open: false } : x)); // fold the player away so the new room is visible
    if (to === screen || wave) return;
    const r = screenRef.current?.getBoundingClientRect();
    setWave({ x: r && cx != null ? cx - r.left : 190, y: r && cy != null ? cy - r.top : 700, key: Date.now() });
    buzz(14);
    setTimeout(() => { setScreen(to); setScrollY(0); }, 420);
    setTimeout(() => setWave(null), 900);
  }, [screen, wave]);
  const step = (d: number, x?: number, y?: number) => { const i = SCREENS.indexOf(screen) + d; if (i >= 0 && i < SCREENS.length) go(SCREENS[i], x, y); };

  function callCrew(e?: React.MouseEvent) { e?.stopPropagation(); setCrew(c => !c); buzz([20, 60, 20]); }
  useEffect(() => { if (!crew) return; const t = setTimeout(() => setCrew(false), 12000); return () => clearTimeout(t); }, [crew]);
  useEffect(() => { const a = setTimeout(() => setBumpy(true), 25000); const b = setTimeout(() => setBumpy(false), 45000); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  useEffect(() => {
    if (!np?.playing) return;
    const t = setInterval(() => setNp(x => { if (!x) return x; const d = durOf(x); return x.t + 1 >= d ? { ...x, i: (x.i + 1) % x.list.length, t: 0 } : { ...x, t: x.t + 1 }; }), 1000);
    return () => clearInterval(t);
  }, [np?.playing]);
  useEffect(() => { if (np?.playing) earn('captain'); }, [np?.playing]); // eslint-disable-line
  useWarp(contentRef, true);

  const nextMoment = MOMENTS.find(m => m.t > progress);
  const film = FILMS.find(f => f.mins < LEFT - 60) ?? FILMS[0];
  const media = screen === 'Music' || screen === 'Movies' ? toItems(screen) : [];

  function shortcut(id: string) {
    switch (id) {
      case 'crew': callCrew(); break;
      case 'calm': setCalm(true); setLightLvl(0); setSeatPreset('Bed'); break;
      case 'arrival': setArrived(true); break;
      case 'mute': setVol(v => (v > 0 ? 0 : 0.6)); say(vol > 0 ? 'Sound off' : 'Sound on'); break;
      case 'pause': setNp(x => x && { ...x, playing: !x.playing }); if (!np) say('Nothing on yet'); break;
      case 'skip': setNp(x => x && { ...x, i: (x.i + 1) % x.list.length, t: 0, playing: true }); if (!np) say('Nothing on yet'); break;
      case 'skip15': setNp(x => x && { ...x, t: x.t + 15 }); say('+15 seconds'); break;
      case 'player': setNp(x => x && { ...x, open: true }); if (!np) say('Nothing on yet'); break;
      case 'subs': say('Subtitles · English'); break;
      case 'quiz': setQuizNow(Date.now()); break;
      case 'read': setLightLvl(0.85); say('Reading light'); break;
      case 'dim': setLightLvl(0.3); say('Nightcap'); break;
      case 'lightoff': setLightLvl(0); say('Lights out'); break;
      case 'massage': setMassage(m => !m); say(massage ? 'Massage off' : 'Massage · gentle'); break;
      default: setSeatPreset(id); say(`Seat · ${id === 'Take-off' ? 'upright' : id.toLowerCase()}`);
    }
  }

  return (
    <main className={`${n.paper} ${plain ? n.plain : ''}`}>
      <h1 className={n.srOnly}>Tahquitz Nostalgia Handset — Lufthansa First Class</h1>
      <div className={n.device}>
        <div ref={screenRef} id="nost-screen" className={n.screen}
          onPointerDown={e => { swipe.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={e => { const d = swipe.current; swipe.current = null; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(e.clientY - d.y) * 1.4) step(dx < 0 ? 1 : -1, e.clientX, e.clientY); }}>

          <button id="crew-call" className={`${n.bell} ${crew ? n.bellOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={callCrew} aria-pressed={crew}>
            <span>🛎</span>{crew ? 'Anna’s coming' : 'Ring'}
          </button>
          <button id="plain-toggle" className={n.modeBtn} onPointerDown={e => e.stopPropagation()} onClick={togglePlain} aria-pressed={plain} aria-label="Plain display">
            <span className={n.modeTrack}><i /></span>{plain ? 'Plain' : 'Classic'}
          </button>

          <div className={n.content} key={screen} ref={contentRef} data-scroll onScroll={e => setScrollY((e.currentTarget as HTMLDivElement).scrollTop)}>
            {screen === 'Journey' && (
              <FlightBento progress={progress} left={fmtMins(LEFT)} scrollY={scrollY} pins={pins} km={KM} bumpy={bumpy}
                below={belowAt(progress)} local={localAt(progress)}
                next={nextMoment && { label: nextMoment.label, in: fmtMins(Math.round((nextMoment.t - progress) * TOTAL)), detail: nextMoment.detail }}
                film={{ title: film.title, ends: fmtMins(LEFT - film.mins) }}
                onBuilt={() => earn('wings')} onCrew={e => callCrew(e)} onFilm={e => go('Movies', e.clientX, e.clientY)} />
            )}
            {(screen === 'Music' || screen === 'Movies') && (
              <Shelf items={media} kind={screen} nowId={np?.list[np.i]?.id} playing={!!np?.playing}
                onOpen={() => setNp(x => x && { ...x, open: true })}
                onPlay={i => setNp({ list: media, i, kind: screen, playing: true, t: 0, open: true })} />
            )}
            {screen === 'Deutsch' && <Deutsch onEarn={() => earn('deutsch')} quizNow={quizNow} />}
            {screen === 'Light' && <PaperLight lvl={lightLvl} setLvl={setLightLvl} warmth={warmth} setWarmth={setWarmth} />}
            {screen === 'Seat' && <PaperSeat preset={seatPreset} setPreset={setSeatPreset} massage={massage} />}
          </div>

          <Player np={np} setNp={f => setNp(f)} vol={vol} setVol={setVol} />
          <TagMenu items={SCREENS} labels={LABELS} current={screen} onGo={go} onShortcut={shortcut} />
          {hint && <div key={hint.k} className={n.hint}>{hint.m}</div>}

          {wave && <div key={wave.key} className={n.wipe} style={{ ['--x' as any]: wave.x + 'px', ['--y' as any]: wave.y + 'px' }} />}

          {crew && (
            <div className={`${n.overlayCard} ${n.crewCard}`} onPointerDown={e => e.stopPropagation()}>
              <span className={n.label}>service bell</span>
              <b>Anna is on her way</b><span className={n.hand}>about two minutes · seat 1A</span>
              <button className={n.paperBtn} onClick={() => setCrew(false)}>Never mind</button>
            </div>
          )}

          {calm && (
            <div className={n.night} onPointerDown={e => e.stopPropagation()} onClick={() => { setCalm(false); setLightLvl(0.4); }}>
              <img src="/handset/nostalgia/clay_clouds.jpg" alt="" />
              <h3>Gute Nacht, Herr Kovach.</h3>
              <p>Lamp out · shade down · seat going flat.<br />Nobody will mention duty-free. We’ll wake you 40 minutes before New York.</p>
              <span className={n.hand}>tap to wake</span>
            </div>
          )}

          {wake && (
            <div className={n.modal} onPointerDown={e => e.stopPropagation()}>
              <div className={`${n.tile} ${n.notes}`} style={{ ['--rot' as any]: '-1deg' }}>
                <span className={n.label}>40 min to New York · {localAt(0.92)} local</span>
                <h3>Guten Morgen, Herr Kovach.</h3>
                {wake === 'rise' ? (<>
                  <p className={n.notesBody}>Your seat is rising gently. What shall it be for breakfast?</p>
                  <div className={n.row}>{['Brezel & butter', 'Eggs Florentine', 'Just coffee'].map(b => <button key={b} className={n.paperBtn} onClick={() => { setBreakfast(b); setWake('chosen'); }}>{b}</button>)}</div>
                </>) : (<>
                  <p className={n.notesBody}><b>{breakfast}</b> — very good. About ten minutes.</p>
                  <button className={n.ink} onClick={() => { setWake(null); setProgress(0.92); setLightLvl(0.55); setSeatPreset('Take-off'); go('Journey'); }}>Carry on</button>
                </>)}
              </div>
            </div>
          )}

          {arrived && (
            <div className={n.modal} onPointerDown={e => e.stopPropagation()}>
              <div className={`${n.tile} ${n.notes}`} style={{ ['--rot' as any]: '1deg' }}>
                <img src="/handset/nostalgia/postcard_nyc.jpg" alt="" className={n.notesPoster} />
                <span className={n.label}>landed · {localAt(1)} local · 21°C, clear</span>
                <h3>Welcome to New York.</h3>
                <dl><div><dt>Gate</dt><dd>B32</dd></div><div><dt>Baggage</dt><dd>Belt 6 · priority</dd></div><div><dt>Car</dt><dd>Waiting, door 4</dd></div></dl>
                <p className={n.notesBody}>{KM.toLocaleString()} km · watched <b>{film.title}</b> · played <b>{ALBUMS[0].title}</b> · {pins.length} pin{pins.length === 1 ? '' : 's'} for the lapel.</p>
                <button className={n.ink} onClick={() => { setArrived(false); setProgress(0.42); }}>Danke schön</button>
              </div>
            </div>
          )}

          <button id="demo-toggle" className={n.demoBtn} onPointerDown={e => e.stopPropagation()} onClick={() => setDemo(d => !d)} aria-label="Demo moments">◎</button>
          {demo && (
            <div className={n.demoSheet} onPointerDown={e => e.stopPropagation()}>
              <button className={n.paperBtn} onClick={() => { setDemo(false); setBumpy(true); setTimeout(() => setBumpy(false), 20000); go('Journey'); }}>Bumpy air</button>
              <button className={n.paperBtn} onClick={() => { setDemo(false); setWake('rise'); }}>Wake-up</button>
              <button className={n.paperBtn} onClick={() => { setDemo(false); setProgress(1); setArrived(true); }}>Arrival</button>
            </div>
          )}

          {!plain && <Stickers />}
          <PinToast k={fresh} />
          <ClaySaver />
          <Loader />
        </div>
      </div>
    </main>
  );
}
