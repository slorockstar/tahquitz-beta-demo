'use client';
// Shelf — a clean "crate" of sleeves standing on edge in perspective (Discogs-style).
// The dial flips through them; the chosen one slides out and turns to face you.
// Centre = play: audio slides a record out of the sleeve and spins; video grows into a round "now playing" frame.
import s from './holo.module.css';

export type ShelfItem = { title: string; sub: string; art: string };

export default function Shelf({ items, index, playing, kind, tilt }: { items: ShelfItem[]; index: number; playing: boolean; kind: 'audio' | 'video'; tilt: { x: number; y: number } }) {
  const it = items[index];
  return (
    <div className={`${s.shelf} ${kind === 'video' ? s.shelfVideo : ''} ${playing ? s.shelfPlaying : ''}`}
      style={{ transform: `rotateY(${tilt.y * 0.25}deg) rotateX(${-tilt.x * 0.15}deg)` }}>
      <div className={s.crate}>
        {items.map((x, i) => {
          const d = i - index, ad = Math.abs(d);
          if (ad > 9) return null;
          // spines packed tight either side; the chosen sleeve stands proud and faces forward
          const xo = d === 0 ? 0 : Math.sign(d) * (88 + (ad - 1) * 30);
          const ry = d === 0 ? 0 : d < 0 ? 72 : -72;
          const z = d === 0 ? 120 : -ad * 6;
          return (
            <div key={x.title} className={`${s.sleeve} ${d === 0 ? s.sleeveOn : ''}`}
              style={{ transform: `translateX(${xo}px) translateZ(${z}px) rotateY(${ry}deg)`, zIndex: 50 - ad, opacity: ad > 7 ? 0.3 : 1 }}>
              <img src={x.art} alt="" draggable={false} />
              <i className={s.sleeveSheen} />
            </div>
          );
        })}
        {kind === 'audio' && <div className={s.record} aria-hidden><i style={{ backgroundImage: `url(${it.art})` }} /></div>}
        {kind === 'video' && playing && <div className={s.progress} aria-hidden><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" /></svg></div>}
      </div>
      <div className={s.caption}><b>{it.title}</b><span>{it.sub}</span></div>
    </div>
  );
}
