'use client';
// Flight screen as a bento sticker-album: uneven tiles, slightly crooked, hand-labelled.
// The brick 727 assembles as you scroll; finish it and you earn the junior wings pin.
import { useEffect, useRef, useState } from 'react';
import s from './nostalgia.module.css';
import LegoPlane from './LegoPlane';
import Builder from './Builder';
import { Doodle, IMG, PINS } from './Extras';

type Props = {
  progress: number; left: string; next?: { label: string; in: string; detail: string[] }; film: { title: string; ends: string };
  bumpy: boolean; below: string; local: string; km: number; scrollY: number; pins: string[]; onBuilt: () => void; onFilm: (e: React.MouseEvent) => void; onCrew: (e: React.MouseEvent) => void;
};

function Flip({ text }: { text: string }) {
  return <span className={s.flip}>{text.split('').map((c, i) => <i key={i + c} style={{ animationDelay: `${i * 70}ms` }}>{c}</i>)}</span>;
}

export default function FlightBento(p: Props) {
  const legoRef = useRef<HTMLDivElement>(null);
  const [build, setBuild] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [building, setBuilding] = useState(false);
  // brick progress follows how far you've scrolled the page (a few bricks are already laid out to invite you)
  useEffect(() => {
    const el = legoRef.current; if (!el) return;
    const sc = el.closest('[data-scroll]') as HTMLElement | null; if (!sc) return;
    const max = Math.max(1, sc.scrollHeight - sc.clientHeight);
    const v = Math.max(0, Math.min(1, 0.12 + (sc.scrollTop / max) * 1.15));
    setBuild(b => Math.max(b, v));
  }, [p.scrollY]);
  useEffect(() => { if (build >= 0.999) p.onBuilt(); }, [build]); // eslint-disable-line

  const px = 30 + p.progress * 240;
  const py = 70 - Math.sin(p.progress * Math.PI) * 44;

  return (
    <div className={s.bento}>
      <header className={`${s.tile} ${s.hello}`} style={{ ['--rot' as any]: '-1deg' }}>
        <span className={s.hand}>Guten Abend, Herr Kovach · seat 1A</span>
        <h2><Flip text={p.left} /><br />to New York</h2>
        <span className={s.kicker}>LH 400 · Frankfurt – New York · the way it used to be</span>
        <Doodle kind="underline" className={s.helloLine} />
      </header>

      <section className={`${s.tile} ${s.map}`} style={{ ['--rot' as any]: '.6deg' }}>
        <span className={s.label}>where we are</span>
        <svg viewBox="0 0 300 120" className={s.mapSvg}>
          <path className={s.coast} d="M0 30 C 20 26, 30 40, 44 36 S 60 60, 52 80 S 70 110, 40 120 L0 120 Z" />
          <path className={s.coast} d="M300 20 C 280 24, 262 18, 256 34 S 240 50, 252 70 S 236 96, 260 120 L300 120 Z" />
          <path className={s.coast} d="M120 6 C 140 2, 168 8, 160 22 S 128 30, 120 6 Z" />
          <path className={s.route} d="M270 70 Q 150 -20 30 70" />
          <path className={s.routeDone} d="M270 70 Q 150 -20 30 70" pathLength={1} style={{ strokeDasharray: `${p.progress} 1` }} />
          <text x="276" y="88" className={s.mapTxt}>FRA</text><text x="16" y="88" className={s.mapTxt}>JFK</text>
          <text x="128" y="16" className={s.mapTxtSm}>Greenland</text>
          <text x="124" y="104" className={s.mapTxtSm}>North Atlantic</text>
          <g transform={`translate(${300 - px} ${py}) rotate(${-10 + p.progress * 20})`} className={s.paperPlane}>
            <path d="M-12 0 L12 -6 L4 0 L12 6 Z" />
          </g>
        </svg>
        <img src={IMG('clay_clouds.jpg')} alt="" className={s.mapCloud} />
        <div className={s.mapFoot}><b>{Math.round(p.progress * 100)}%</b> flown · {Math.round(p.km * p.progress).toLocaleString()} km · below: {p.below}</div>
      </section>

      <section ref={legoRef} className={`${s.tile} ${s.legoTile}`} style={{ ['--rot' as any]: '-1.4deg' }}>
        <span className={s.label}>kit 1560 · scroll to assemble</span>
        <LegoPlane progress={build} />
        <div className={s.legoFoot}>{build >= 0.999 ? <b className={s.hand}>Built. Exactly as you remember it.</b> : <span>{Math.round(build * 100)}% assembled</span>}
          <button className={s.ink} onPointerDown={e => e.stopPropagation()} onClick={() => setBuilding(true)}>{build >= 0.999 ? 'Build it again' : 'Build it yourself'}</button>
        </div>
        {building && <Builder onClose={() => setBuilding(false)} onDone={() => { setBuild(1); p.onBuilt(); }} />}
      </section>

      <button className={`${s.tile} ${s.crewTile}`} style={{ ['--rot' as any]: '2deg' }} onPointerDown={e => e.stopPropagation()} onClick={p.onCrew}>
        <span className={s.ding}>ding</span><span className={s.hand}>call Anna</span>
      </button>

      <section className={`${s.tile} ${s.weather}`} style={{ ['--rot' as any]: '1.2deg' }}>
        <img src={IMG('clay_clouds.jpg')} alt="" />
        <div><b>{p.local}</b><span>local time below</span></div>
      </section>

      <button className={`${s.tile} ${s.postcard} ${flipped ? s.flipped : ''}`} style={{ ['--rot' as any]: '-2.2deg' }} onPointerDown={e => e.stopPropagation()} onClick={() => setFlipped(f => !f)}>
        <span className={s.pcFront} style={{ backgroundImage: `url(${IMG(p.progress < 0.6 ? 'postcard_greenland.jpg' : 'postcard_nyc.jpg')})` }}><i className={s.stamp}>LH</i></span>
        <span className={s.pcBack}><span className={s.hand}>Dear Michael,<br />{p.progress < 0.6 ? 'Greenland is waving at you from the left window. Wave back, nobody’s watching.' : 'Manhattan is putting the kettle on. See you soon.'}<br />— the cockpit</span><i className={`${s.stamp} ${s.franked}`}>1A</i></span>
      </button>

      <section className={`${s.tile} ${s.cork}`} style={{ ['--rot' as any]: '.8deg' }}>
        <span className={s.label}>lapel pins</span>
        <div className={s.pins}>
          {Object.keys(PINS).map(k => (
            <figure key={k} className={`${s.pinSlot} ${p.pins.includes(k) ? s.pinOn : s.pinOff}`}>
              <span>{p.pins.includes(k) ? <img src={IMG(PINS[k].img + '.png')} alt={PINS[k].name} /> : '?'}</span>
              <figcaption>{p.pins.includes(k) ? PINS[k].name : PINS[k].how}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {p.next && (
        <button className={`${s.tile} ${s.menuCard} ${menuOpen ? s.menuOpen : ''}`} style={{ ['--rot' as any]: '-.8deg' }} onPointerDown={e => e.stopPropagation()} onClick={() => setMenuOpen(o => !o)}>
          <span className={s.label}>coming up</span>
          <b>{p.next.label}</b><span className={s.hand}>in {p.next.in}</span>
          {menuOpen && <ul>{p.next.detail.map(d => <li key={d} className={s.hand}>{d}</li>)}</ul>}
        </button>
      )}

      <button className={`${s.tile} ${s.filmTile}`} style={{ ['--rot' as any]: '1.6deg' }} onPointerDown={e => e.stopPropagation()} onClick={p.onFilm}>
        <span className={s.label}>tonight’s picture</span>
        <b>{p.film.title}</b><span>ends {p.film.ends} before landing</span>
        <Doodle kind="arrow" className={s.filmArrow} />
      </button>

      {p.bumpy && (
        <section className={`${s.tile} ${s.bumpy}`} style={{ ['--rot' as any]: '-1deg' }}>
          <span className={s.wobble}>〰</span><div><b>A little bumpy, ~10 min.</b> <span className={s.hand}>Nothing the captain hasn’t seen. Belt on, glass down.</span></div>
        </section>
      )}

      <section className={`${s.tile} ${s.bag}`} style={{ ['--rot' as any]: '2.4deg' }}>
        <img src={IMG('lego_727.jpg')} alt="Vintage LEGO Lufthansa 727" />
        <span className={s.hand}>the real one, 1972 — the crew keep a boxed kit for you</span>
      </section>
    </div>
  );
}
