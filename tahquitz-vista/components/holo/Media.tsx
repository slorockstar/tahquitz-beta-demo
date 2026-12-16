'use client';
// Media — Audio & Video, iOS-clean. A cover flow of albums/films that leans with the phone's tilt,
// and a glass track list under it. Dial turns through covers; centre opens the list; turn picks a track;
// centre plays it (rows show a live equaliser); MENU steps back to the covers.
import s from './holo.module.css';

export type MediaItem = { title: string; sub: string; art: string; tracks: { name: string; len: string }[] };
const W1 = ['Blue', 'Silver', 'Night', 'Paper', 'Glass', 'Ocean', 'Velvet', 'Golden', 'Quiet', 'Neon', 'Northern', 'Slow', 'Open', 'Hidden', 'Distant', 'Soft'];
const W2 = ['Hour', 'Runway', 'Signal', 'Harbour', 'Lights', 'Letters', 'Orbit', 'Tides', 'Window', 'Weather', 'Rooms', 'Rivers', 'Horizon', 'Echo', 'Garden', 'Meridian'];
export const makeTracks = (seed: number, n: number, video = false) => Array.from({ length: n }, (_, i) => {
  const a = W1[(seed * 7 + i * 3) % W1.length], b = W2[(seed * 5 + i * 11) % W2.length];
  const m = video ? 8 + ((seed + i * 7) % 40) : 2 + ((seed + i * 3) % 4), sec = (seed * 13 + i * 29) % 60;
  return { name: video ? `${i + 1}. ${a} ${b}` : `${a} ${b}`, len: `${m}:${String(sec).padStart(2, '0')}` };
});

export default function Media({ items, index, list, track, playing, kind, tilt }: { items: MediaItem[]; index: number; list: boolean; track: number; playing: number | null; kind: 'audio' | 'video'; tilt: { x: number; y: number } }) {
  const it = items[index];
  const video = kind === 'video';
  // keep the highlighted row in view (5 visible rows)
  const first = Math.max(0, Math.min(it.tracks.length - 5, track - 2));
  return (
    <div className={`${s.media} ${video ? s.mediaVideo : ''} ${list ? s.mediaList : ''}`}>
      <div className={s.flow}>
        {items.map((x, i) => {
          const d = i - index, ad = Math.abs(d); if (ad > 3) return null;
          const tx = d * (video ? 86 : 96) + (d ? Math.sign(d) * 40 : 0);
          return (
            <div key={x.title} className={`${s.cover} ${d === 0 ? s.coverOn : ''}`}
              style={{ transform: `translateX(${tx}px) translateZ(${d === 0 ? 0 : -140 - ad * 40}px) rotateY(${d === 0 ? tilt.y * 0.5 : d < 0 ? 48 : -48}deg) rotateX(${d === 0 ? -tilt.x * 0.4 : 0}deg)`, zIndex: 10 - ad, opacity: ad === 3 ? 0 : 1 - ad * 0.18 }}>
              <img src={x.art} alt="" draggable={false} />
              {d === 0 && <i className={s.coverGlare} style={{ backgroundPosition: `${50 + tilt.y * 2}% ${50 + tilt.x * 2}%` }} />}
            </div>
          );
        })}
      </div>
      <div className={s.meta}><b>{it.title}</b><span>{it.sub}</span></div>
      <div className={s.glassList}>
        <div className={s.listHead}><span>{video ? 'Chapters' : 'Tracks'}</span><span>{it.tracks.length}</span></div>
        {it.tracks.slice(first, first + 5).map((t, k) => { const i = first + k; const on = list && i === track, now = playing === i;
          return <div key={i} className={`${s.row} ${on ? s.rowOn : ''} ${now ? s.rowNow : ''}`}>
            <span className={s.rowNum}>{now ? <i className={s.eq}><b /><b /><b /></i> : String(i + 1).padStart(2, '0')}</span>
            <span className={s.rowName}>{video ? t.name.replace(/^\d+\.\s/, '') : t.name}</span><span className={s.rowLen}>{t.len}</span></div>; })}
      </div>
    </div>
  );
}
