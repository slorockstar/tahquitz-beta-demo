'use client';
// Basic handset — clean, brand-inspired (navy/blue gradients, Helvetica). Round shapes only.
// Home is the live flight track under the stars. Screens change through a liquid flood that reverses colours.
// Media: a crate of sleeves (top edges only) — swipe with your finger, pinch to open, tilt to see front & back.
import { useCallback, useEffect, useRef, useState } from 'react';
import s from './basic.module.css';
import { ALBUMS, FILMS, fmtMins } from '@/components/dashboard/firstLibrary';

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
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 73) % 340, y: (i * 131) % 230, r: ((i * 7) % 3) * 0.4 + 0.4, d: (i % 7) * 0.6 }));

type Item = { id: string; art: string; title: string; sub: string; back: string[]; cta: string };

export default function HandsetBasic() {
  const [tilt, setTilt] = useState<Tilt>({ x: 0, y: 0 });
  const [needsPerm, setNeedsPerm] = useState(false);
  const [screen, setScreen] = useState<Screen>('Journey');
  const [wave, setWave] = useState<{ x: number; y: number; color: string; key: number } | null>(null);
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [crew, setCrew] = useState(false);
  const [lightLvl, setLightLvl] = useState(0.6);
  const [warmth, setWarmth] = useState<'Warm' | 'Neutral' | 'Cool'>('Warm');
  const [recline, setRecline] = useState(0.2); // 0 upright → 1 bed
  const [massage, setMassage] = useState(false);
  const base = useRef<Tilt | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const crate = useRef<{ pts: Map<number, { x: number; y: number }>; d0: number; y: number; x: number; moved: number }>({ pts: new Map(), d0: 0, y: 0, x: 0, moved: 0 });
  const knob = useRef<{ y: number; v: number } | null>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  const light = LIGHT[screen];
  const items: Item[] = screen === 'Music'
    ? ALBUMS.map(a => ({ id: a.id, art: a.art, title: a.title, sub: `${a.artist} · ${a.year}`, back: a.tracks.slice(0, 6).map(t => `${t.n}. ${t.title}`), cta: 'Play album' }))
    : FILMS.map(f => ({ id: f.id, art: f.art, title: f.title, sub: `${f.genre} · ${fmtMins(f.mins)}`, back: [f.synopsis, `Directed by ${f.director}`, f.cast.join(', '), f.mins < LEFT - 40 ? `Ends ${fmtMins(LEFT - f.mins)} before landing` : 'Longer than the flight left'], cta: 'Watch now' }));

  const local = (r: DOMRect | undefined, cx?: number, cy?: number) => ({
    x: r && cx != null ? cx - r.left : (r?.width ?? 380) / 2,
    y: r && cy != null ? cy - r.top : (r?.height ?? 800) / 2,
  });

  const go = useCallback((to: Screen, cx?: number, cy?: number) => {
    if (to === screen || wave) return;
    const p = local(screenRef.current?.getBoundingClientRect(), cx, cy);
    setWave({ ...p, color: LIGHT[to] ? BG.light : BG.dark, key: Date.now() });
    buzz(14);
    setTimeout(() => { setScreen(to); setIdx(0); setOpen(false); setFlipped(false); }, 560);
    setTimeout(() => setWave(null), 1100);
  }, [screen, wave]);

  const step = (dir: number, cx?: number, cy?: number) => {
    const n = SCREENS.indexOf(screen) + dir;
    if (n >= 0 && n < SCREENS.length) go(SCREENS[n], cx, cy);
  };
  const move = (dir: number) => setIdx(i => { const n = clamp(i + dir, 0, items.length - 1); if (n !== i) { buzz(); setFlipped(false); } return n; });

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
      const raw = { x: e.beta ?? 0, y: e.gamma ?? 0 };
      if (!base.current) base.current = raw;
      setTilt({ x: clamp(raw.x - base.current.x, -40, 40), y: clamp(raw.y - base.current.y, -60, 60) });
    };
    const onMouse = (e: MouseEvent) => setTilt({ x: (e.clientY / window.innerHeight - 0.5) * 30, y: (e.clientX / window.innerWidth - 0.5) * 60 });
    window.addEventListener('deviceorientation', onOri);
    window.addEventListener('mousemove', onMouse);
    return () => { window.removeEventListener('deviceorientation', onOri); window.removeEventListener('mousemove', onMouse); };
  }, []);

  async function enableMotion() {
    try { await (window as any).DeviceOrientationEvent.requestPermission(); } catch {}
    base.current = null; setNeedsPerm(false); buzz(20);
  }

  // ---- crate gestures: 1 finger = swipe through, 2 fingers = pinch open/close
  const dist = (m: Map<number, { x: number; y: number }>) => { const [a, b] = [...m.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const cDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const c = crate.current;
    c.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (c.pts.size === 1) { c.x = e.clientX; c.y = e.clientY; c.moved = 0; }
    if (c.pts.size === 2) c.d0 = dist(c.pts);
  };
  const cMove = (e: React.PointerEvent) => {
    const c = crate.current;
    if (!c.pts.has(e.pointerId)) return;
    c.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (c.pts.size === 2) {
      const d = dist(c.pts);
      if (!open && d - c.d0 > 50) { setOpen(true); buzz(25); c.d0 = d; c.moved++; }
      if (open && c.d0 - d > 50) { setOpen(false); setFlipped(false); buzz(15); c.d0 = d; c.moved++; }
      return;
    }
    const step = open ? 70 : 36;
    const delta = open ? e.clientX - c.x : e.clientY - c.y;
    if (Math.abs(delta) > step) { move(delta < 0 ? 1 : -1); if (open) c.x = e.clientX; else c.y = e.clientY; c.moved++; }
  };
  const cUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    const c = crate.current;
    const wasSingle = c.pts.size === 1;
    c.pts.delete(e.pointerId);
    if (wasSingle && c.moved === 0) { if (!open) { setOpen(true); buzz(20); } else setFlipped(f => !f); }
  };

  const par = (k: number) => `translate3d(${tilt.y * k * 0.5}px, ${tilt.x * k}px, 0)`;
  const cur = items[idx];
  const plane = bez(PROGRESS);
  const arcPath = `M${A.x},${A.y} Q${C.x},${C.y} ${B.x},${B.y}`;
  const nextMoment = MOMENTS.find(m => m.t > PROGRESS);
  const film = FILMS.find(f => f.mins < LEFT - 60) ?? FILMS[0];
  const coverSpin = clamp(tilt.y * 3, -180, 180) + (flipped ? 180 : 0);

  return (
    <main className={s.page}>
      <h1 className={s.srOnly}>Tahquitz Basic Handset</h1>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
        </filter>
      </svg>

      <div className={s.device} style={{ transform: `perspective(1400px) rotateX(${-tilt.x * 0.2}deg) rotateY(${tilt.y * 0.15}deg)` }}>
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
                  <div className={s.eyebrow}>{open ? 'Tilt to turn · tap to flip · pinch to close' : 'Swipe the edges · pinch to open'}</div>
                  <h2 className={s.title}><b>{screen}</b></h2>
                </header>
                <div className={`${s.crate} ${open ? s.crateOpen : ''}`} onPointerDown={cDown} onPointerMove={cMove} onPointerUp={cUp} onPointerCancel={cUp}
                  onWheel={e => { if (Math.abs(e.deltaY) > 14) move(e.deltaY > 0 ? 1 : -1); }}>
                  {items.map((it, i) => {
                    const d = i - idx;
                    if (Math.abs(d) > 7) return null;
                    if (open) {
                      if (Math.abs(d) > 1) return null;
                      const t = d === 0
                        ? `translateZ(0) rotateY(${coverSpin}deg)`
                        : `translateX(${d * 230}px) translateZ(-160px) rotateY(${-d * 50}deg)`;
                      return (
                        <div key={it.id} className={s.card3d} style={{ transform: t, opacity: d === 0 ? 1 : 0.4 }}>
                          <div className={s.face} style={{ backgroundImage: `url(${it.art})` }}><span className={s.glare} style={{ opacity: 0.15 + Math.abs(tilt.y) / 120 }} /></div>
                          <div className={`${s.face} ${s.back}`}>
                            <b>{it.title}</b><em>{it.sub}</em>
                            {it.back.map((l, k) => <p key={k}>{l}</p>)}
                            <span className={s.play}>{it.cta}</span>
                          </div>
                        </div>
                      );
                    }
                    // closed: only the top edge of each sleeve shows
                    const y = d < 0 ? d * 10 - 30 : d === 0 ? 0 : 70 + d * 34;
                    return (
                      <div key={it.id} className={s.edge}
                        style={{ transform: `translateY(${y}px) translateZ(${d === 0 ? 40 : -Math.abs(d) * 18}px) rotateX(${d === 0 ? -8 : -62}deg)`, zIndex: 100 - Math.abs(d), opacity: d < -2 ? 0 : 1, backgroundImage: `url(${it.art})` }}>
                        <span className={s.edgeLbl}>{it.title}</span>
                      </div>
                    );
                  })}
                </div>
                <div className={s.caption} key={cur?.id}>
                  <div className={s.capTitle}>{cur?.title}</div>
                  <div className={s.capSub}>{cur?.sub} · {idx + 1}/{items.length}</div>
                </div>
              </>
            )}

            {screen === 'Light' && (
              <>
                <header className={s.top}>
                  <div className={s.eyebrow}>Reading light · slide the glow</div>
                  <h2 className={s.title}><b>{Math.round(lightLvl * 100)}%</b><br />{warmth.toLowerCase()} light</h2>
                </header>
                <div className={s.lampWrap}
                  onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); knob.current = { y: e.clientY, v: lightLvl }; }}
                  onPointerMove={e => { if (knob.current) setLightLvl(clamp(knob.current.v - (e.clientY - knob.current.y) / 220, 0, 1)); }}
                  onPointerUp={e => { e.stopPropagation(); knob.current = null; buzz(); }}>
                  <span className={`${s.lamp} ${s['lamp' + warmth]}`} style={{ ['--lvl' as any]: lightLvl }} />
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

            {screen === 'Seat' && (
              <>
                <header className={s.top}>
                  <div className={s.eyebrow}>Seat 2A · drag to recline</div>
                  <h2 className={s.title}><b>{recline < 0.15 ? 'Upright' : recline < 0.7 ? 'Lounge' : 'Bed'}</b><br />{Math.round(recline * 180)}°</h2>
                </header>
                <div className={s.seatWrap}
                  onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); knob.current = { y: e.clientY, v: recline }; }}
                  onPointerMove={e => { if (knob.current) setRecline(clamp(knob.current.v + (e.clientY - knob.current.y) / 220, 0, 1)); }}
                  onPointerUp={e => { e.stopPropagation(); knob.current = null; buzz(); }}>
                  <svg viewBox="0 0 300 200" className={s.seatSvg}>
                    <g className={s.seatG}>
                      <rect x="110" y="120" width="90" height="22" rx="11" className={s.seatPart} />
                      <rect x="110" y="120" width="22" height="90" rx="11" className={s.seatPart} style={{ transform: `rotate(${90 + recline * 90}deg)`, transformOrigin: '121px 131px', transition: 'transform .5s cubic-bezier(.3,1.3,.5,1)' }} />
                      <rect x="190" y="120" width="70" height="20" rx="10" className={s.seatPart} style={{ transform: `rotate(${-70 + recline * 70}deg)`, transformOrigin: '195px 130px', transition: 'transform .5s cubic-bezier(.3,1.3,.5,1)' }} />
                      {massage && [0, 1, 2].map(i => <circle key={i} cx={150} cy={131} r={20} className={s.massage} style={{ animationDelay: `${i * 0.4}s` }} />)}
                    </g>
                  </svg>
                </div>
                <div className={s.chips}>
                  {([['Upright', 0], ['Lounge', 0.45], ['Bed', 1]] as const).map(([n, v]) => (
                    <button key={n} id={`seat-${n.toLowerCase()}`} className={`${s.chip} ${Math.abs(recline - v) < 0.1 ? s.chipOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setRecline(v); buzz(); }}>{n}</button>
                  ))}
                  <button id="seat-massage" className={`${s.chip} ${massage ? s.chipOn : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setMassage(m => !m); buzz(); }}>Massage</button>
                </div>
              </>
            )}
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
