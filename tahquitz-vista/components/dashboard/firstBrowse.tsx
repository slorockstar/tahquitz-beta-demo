'use client';
/* Meridian First · ENHANCED browse (Watch / Listen), standby screen, wake alarm, light scenes.
   Only rendered when `plus` is on. Sizes are board pixels (1286×2590), tuned for older eyes: ≥28px text, big targets. */
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MIcon } from './firstIcons';
import { FILMS, ALBUMS, PLAYLISTS, fmtMins, fmtSecs, type Film, type Album, type Track } from './firstLibrary';

const W = 1186, H = 1100;
type Cue = (c: 'tick' | 'select' | 'detent' | 'call' | 'wake' | 'bridge') => void;
const stop = (e: React.PointerEvent) => e.stopPropagation();

/* ---------- favourites (saved in this browser) ---------- */
const LS_FAV = 'meridian.first.favs';
export function useFavs() {
  const [favs, setFavs] = useState<string[]>([]);
  useEffect(() => { try { setFavs(JSON.parse(localStorage.getItem(LS_FAV) || '[]')); } catch { /* private */ } }, []);
  const toggle = (id: string) => setFavs((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; try { localStorage.setItem(LS_FAV, JSON.stringify(n)); } catch { /* private */ } return n; });
  return { favs, toggle };
}

/* ---------- artwork with a designed fallback (if an image is missing, it still looks like a poster) ---------- */
function Art({ src, hue, title, sub, className, style, square }: { src: string; hue: number; title: string; sub?: string; className?: string; style?: React.CSSProperties; square?: boolean }) {
  const [bad, setBad] = useState(false);
  return (
    <div className={`relative overflow-hidden ${className ?? ''}`} style={{ background: `linear-gradient(165deg, hsl(${hue} 55% 38%), hsl(${hue + 30} 45% 12%))`, ...style }}>
      {!bad && <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" onError={() => setBad(true)} draggable={false} />}
      {bad && (
        <div className={`absolute inset-0 flex flex-col ${square ? 'justify-center items-center text-center' : 'justify-end'} p-6`}>
          <p className="font-semibold leading-[1.05]" style={{ fontSize: square ? 36 : 34, fontFamily: 'Georgia, serif' }}>{title}</p>
          {sub && <p className="text-[24px] text-white/70 mt-2">{sub}</p>}
        </div>
      )}
    </div>
  );
}
const Heart = ({ on, accent, size = 44 }: { on: boolean; accent: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? accent : 'none'} stroke={on ? accent : '#fff'} strokeWidth="1.8"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
);

/* =====================================================================================
   WATCH — Netflix-style rows, filters, Top 10, Help me choose, details, trailer PiP
   ===================================================================================== */
const FILTERS = ['All', 'New', 'Movies', 'TV', 'Kids', 'Short'] as const;
type Filter = typeof FILTERS[number];
const MOODS_PICK: [string, string[]][] = [['Relax', ['Drama', 'Romance', 'Documentary', 'Nature series']], ['Laugh', ['Comedy', 'Family', 'Animation']], ['Thrill', ['Thriller', 'Action', 'Mystery', 'Sci-Fi', 'Adventure']], ['Learn', ['Documentary', 'Nature series', 'Drama']]];

export function WatchBrowse({ accent, cue, flash, playingTitle, kidsOnly, favs, toggleFav, onPlay, scrollRef }: {
  accent: string; cue: Cue; flash: (s: string) => void; playingTitle: string; kidsOnly: boolean;
  favs: string[]; toggleFav: (id: string) => void; onPlay: (f: Film) => void; scrollRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [filter, setFilter] = useState<Filter>(kidsOnly ? 'Kids' : 'All');
  const [open, setOpen] = useState<Film | null>(null);
  const [pip, setPip] = useState<Film | null>(null);
  const [helper, setHelper] = useState<{ step: 0 | 1 | 2; mood?: string; short?: boolean } | null>(null);
  useEffect(() => { if (!pip) return; const id = setTimeout(() => setPip(null), 15000); return () => clearTimeout(id); }, [pip]);

  const pool = kidsOnly ? FILMS.filter((f) => f.kids) : FILMS;
  const now = FILMS.find((f) => f.title === playingTitle);
  const top10 = pool.filter((f) => f.top).sort((a, b) => a.top! - b.top!);
  const fresh = pool.filter((f) => f.isNew);
  const because = now ? pool.filter((f) => f.id !== now.id).sort((a, b) => Math.abs(a.hue - now.hue) - Math.abs(b.hue - now.hue)).slice(0, 6) : pool.slice(0, 6);
  const mine = pool.filter((f) => favs.includes(f.id));
  const filtered = filter === 'All' ? [] : pool.filter((f) => filter === 'New' ? f.isNew : filter === 'Movies' ? f.kind === 'Movies' : filter === 'TV' ? f.kind === 'TV' : filter === 'Kids' ? f.kids : f.mins < 90);
  const picks = helper?.step === 2 ? pool.filter((f) => (MOODS_PICK.find(([m]) => m === helper.mood)?.[1] ?? []).includes(f.genre) && (!helper.short || f.mins < 100)).concat(pool).filter((f, i, a) => a.indexOf(f) === i).slice(0, 3) : [];

  const Card = ({ f, rank }: { f: Film; rank?: number }) => (
    <button onPointerDown={stop} onClick={() => { cue('select'); setOpen(f); }} className="relative shrink-0 text-left" style={{ width: rank ? 380 : 270 }}>
      {rank && <span className="absolute left-0 bottom-0 font-black leading-none select-none" style={{ fontSize: 240, color: 'transparent', WebkitTextStroke: `4px ${accent}`, letterSpacing: '-.06em' }}>{rank}</span>}
      <Art src={f.art} hue={f.hue} title={f.title} className="rounded-[28px]" style={{ width: 270, height: 400, marginLeft: rank ? 110 : 0, boxShadow: '0 20px 40px rgba(0,0,0,.5)' }} />
      {f.isNew && <span className="absolute top-4 px-4 py-1 rounded-full text-[22px] font-semibold text-black" style={{ left: (rank ? 110 : 0) + 16, background: accent }}>NEW</span>}
      {favs.includes(f.id) && <span className="absolute top-4" style={{ left: (rank ? 110 : 0) + 214 }}><Heart on accent={accent} size={40} /></span>}
    </button>
  );
  const RowOf = ({ title, list, ranked }: { title: string; list: Film[]; ranked?: boolean }) => !list.length ? null : (
    <section className="mb-10">
      <p className="text-[34px] font-semibold px-12 mb-4">{title}</p>
      <div className="flex gap-6 overflow-x-auto px-12 pb-2" style={{ scrollbarWidth: 'none', touchAction: 'pan-x' }} onPointerDown={stop}>
        {list.map((f, i) => <Card key={f.id} f={f} rank={ranked ? i + 1 : undefined} />)}
      </div>
    </section>
  );

  return (
    <div className="absolute inset-0">
      {/* filters + help me choose */}
      <div className="absolute left-0 right-0 top-0 z-10 flex gap-3 px-12 pt-8 pb-6 overflow-x-auto" style={{ background: 'linear-gradient(rgba(5,6,10,.95) 70%, transparent)', scrollbarWidth: 'none' }} onPointerDown={stop}>
        <button onClick={() => { cue('select'); setHelper({ step: 0 }); }} className="shrink-0 px-8 py-4 rounded-full text-[30px] font-semibold text-black" style={{ background: accent }}>✦ Help me choose</button>
        {FILTERS.map((c) => (
          <button key={c} onClick={() => { cue('tick'); setFilter(c); scrollRef.current?.scrollTo({ top: 0 }); }} className="shrink-0 px-8 py-4 rounded-full text-[30px]"
            style={{ background: filter === c ? '#fff' : 'rgba(255,255,255,.08)', color: filter === c ? '#000' : 'rgba(255,255,255,.8)' }}>{c}</button>
        ))}
      </div>
      <div ref={scrollRef} className="absolute inset-0 overflow-y-auto pt-[140px] pb-[200px]" style={{ scrollbarWidth: 'none', touchAction: 'pan-y', scrollBehavior: 'smooth' }} onPointerDown={stop}>
        {filter === 'All' ? (<>
          {now && (
            <section className="mb-10 px-12">
              <p className="text-[34px] font-semibold mb-4">Continue watching</p>
              <button onClick={() => { cue('select'); setOpen(now); }} className="w-full flex items-center gap-8 rounded-[32px] p-5 bg-white/5 border border-white/10 text-left">
                <Art src={now.art} hue={now.hue} title="" className="rounded-[22px] shrink-0" style={{ width: 300, height: 170 }} />
                <span className="flex-1 min-w-0"><span className="block text-[40px] font-semibold truncate">{now.title}</span><span className="block text-[28px] text-white/55">{now.genre} · {fmtMins(now.mins)}</span>
                  <span className="block mt-4 h-[10px] rounded-full bg-white/12 overflow-hidden"><span className="block h-full rounded-full" style={{ width: '33%', background: accent }} /></span></span>
                <span className="w-[110px] h-[110px] rounded-full flex items-center justify-center text-black shrink-0" style={{ background: accent }}><MIcon name="play" size={52} /></span>
              </button>
            </section>
          )}
          <RowOf title="Top 10 on board today" list={top10} ranked />
          <RowOf title="New this month" list={fresh} />
          <RowOf title={now ? `Because you watched ${now.title}` : 'Recommended for you'} list={because} />
          <RowOf title="My list" list={mine} />
        </>) : (
          <div className="grid grid-cols-3 gap-6 px-12">
            {filtered.map((f) => <Card key={f.id} f={f} />)}
            {!filtered.length && <p className="col-span-3 text-[34px] text-white/55 py-20 text-center">Nothing here yet</p>}
          </div>
        )}
      </div>

      {/* details */}
      <AnimatePresence>{open && (
        <motion.div className="absolute inset-0 z-20 overflow-y-auto" style={{ background: 'rgba(6,8,12,.97)' }} onPointerDown={stop}
          initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={{ type: 'spring', stiffness: 220, damping: 26 }}>
          <Art src={open.art} hue={open.hue} title="" className="absolute inset-x-0 top-0 opacity-30" style={{ height: 520, maskImage: 'linear-gradient(black, transparent)', filter: 'blur(30px)' }} />
          <button onClick={() => setOpen(null)} aria-label="Close" className="absolute right-10 top-10 w-[110px] h-[110px] rounded-full bg-white/10 text-[56px] z-10">×</button>
          <div className="relative flex gap-10 px-12 pt-12">
            <Art src={open.art} hue={open.hue} title={open.title} className="rounded-[32px] shrink-0" style={{ width: 360, height: 534, boxShadow: '0 30px 60px rgba(0,0,0,.6)' }} />
            <div className="flex-1 pr-24">
              {open.top && <p className="text-[26px] font-semibold mb-2" style={{ color: accent }}>#{open.top} on board today</p>}
              <p className="text-[60px] font-semibold leading-tight">{open.title}</p>
              <p className="text-[30px] text-white/65 mt-3">{open.year} · {open.genre} · {fmtMins(open.mins)} · {open.rating}</p>
              <p className="text-[32px] text-white/85 mt-6 leading-snug">{open.synopsis}</p>
              <p className="text-[28px] text-white/55 mt-6"><span className="text-white/40">Director </span>{open.director}</p>
              <p className="text-[28px] text-white/55 mt-1"><span className="text-white/40">Starring </span>{open.cast.join(', ')}</p>
            </div>
          </div>
          <div className="relative grid grid-cols-2 gap-5 px-12 mt-10 pb-12">
            <button onClick={() => { onPlay(open); setOpen(null); }} className="col-span-2 py-8 rounded-[32px] text-[40px] font-semibold text-black flex items-center justify-center gap-4" style={{ background: accent }}><MIcon name="play" size={48} />Play on seat screen</button>
            <button onClick={() => { cue('select'); setPip(open); setOpen(null); }} className="py-7 rounded-[32px] text-[32px] bg-white/10">Trailer here</button>
            <button onClick={() => { cue('bridge'); flash(`Trailer · ${open.title} on your seat screen`); }} className="py-7 rounded-[32px] text-[32px] bg-white/10">Trailer on seat screen</button>
            <button onClick={() => { cue('tick'); toggleFav(open.id); flash(favs.includes(open.id) ? 'Removed from My list' : 'Added to My list'); }} className="col-span-2 py-7 rounded-[32px] text-[32px] border border-white/15 flex items-center justify-center gap-4"><Heart on={favs.includes(open.id)} accent={accent} />{favs.includes(open.id) ? 'In My list' : 'Add to My list'}</button>
          </div>
        </motion.div>)}
      </AnimatePresence>

      {/* help me choose */}
      <AnimatePresence>{helper && (
        <motion.div className="absolute inset-0 z-30 px-12 pt-12" style={{ background: 'rgba(6,8,12,.97)' }} onPointerDown={stop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="flex items-center justify-between mb-10">
            <p className="text-[52px] font-semibold">{helper.step === 0 ? 'What are you in the mood for?' : helper.step === 1 ? 'How much time?' : 'Try one of these'}</p>
            <button onClick={() => setHelper(null)} aria-label="Close" className="w-[110px] h-[110px] rounded-full bg-white/10 text-[56px]">×</button>
          </div>
          {helper.step === 0 && <div className="grid grid-cols-2 gap-6">{MOODS_PICK.map(([m]) => <button key={m} onClick={() => { cue('select'); setHelper({ step: 1, mood: m }); }} className="py-16 rounded-[36px] text-[48px] font-semibold bg-white/6 border border-white/12">{m}</button>)}</div>}
          {helper.step === 1 && <div className="grid grid-cols-2 gap-6">{[['Under 1½ hours', true], ['Any length', false]].map(([l, s]) => <button key={String(l)} onClick={() => { cue('select'); setHelper({ ...helper, step: 2, short: s as boolean }); }} className="py-16 rounded-[36px] text-[44px] font-semibold bg-white/6 border border-white/12">{l}</button>)}</div>}
          {helper.step === 2 && <div className="flex gap-8 justify-center">{picks.map((f) => (
            <button key={f.id} onClick={() => { setHelper(null); setOpen(f); }} className="text-left" style={{ width: 320 }}>
              <Art src={f.art} hue={f.hue} title={f.title} className="rounded-[28px]" style={{ width: 320, height: 474 }} />
              <p className="text-[32px] font-semibold mt-4 truncate">{f.title}</p><p className="text-[26px] text-white/55">{f.genre} · {fmtMins(f.mins)}</p>
            </button>))}</div>}
        </motion.div>)}
      </AnimatePresence>

      {/* trailer picture-in-picture */}
      <AnimatePresence>{pip && (
        <motion.div className="absolute z-40 rounded-[32px] overflow-hidden border border-white/20" style={{ right: 30, bottom: 30, width: 560, height: 315, boxShadow: '0 30px 60px rgba(0,0,0,.7)' }} onPointerDown={stop}
          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
          <motion.div className="absolute inset-0" initial={{ scale: 1.05, x: 0 }} animate={{ scale: 1.35, x: -40 }} transition={{ duration: 15, ease: 'linear' }}>
            <Art src={pip.art} hue={pip.hue} title="" className="absolute inset-0" />
          </motion.div>
          <div className="absolute inset-0" style={{ background: 'linear-gradient(transparent 40%, rgba(0,0,0,.85))' }} />
          <p className="absolute left-6 bottom-10 text-[30px] font-semibold">{pip.title} · Trailer</p>
          <motion.div className="absolute left-0 bottom-0 h-[8px]" style={{ background: accent }} initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 15, ease: 'linear' }} />
          <button onClick={() => setPip(null)} aria-label="Close trailer" className="absolute right-4 top-4 w-[80px] h-[80px] rounded-full bg-black/60 text-[44px]">×</button>
          <button onClick={() => { cue('bridge'); flash(`Trailer · ${pip.title} on your seat screen`); setPip(null); }} className="absolute left-4 top-4 px-6 h-[80px] rounded-full bg-black/60 text-[26px]">⇱ Seat screen</button>
        </motion.div>)}
      </AnimatePresence>
    </div>
  );
}

/* =====================================================================================
   LISTEN — Spotify-style library: playlists, favourites, albums → track list
   ===================================================================================== */
export function MusicBrowse({ accent, cue, flash, nowTitle, favs, toggleFav, onPlay, scrollRef }: {
  accent: string; cue: Cue; flash: (s: string) => void; nowTitle: string; favs: string[]; toggleFav: (id: string) => void;
  onPlay: (a: Album, t: Track) => void; scrollRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [album, setAlbum] = useState<Album | null>(null);
  const [list, setList] = useState<typeof PLAYLISTS[number] | null>(null);
  const tid = (a: Album, t: Track) => `${a.id}#${t.n}`;
  const favTracks = useMemo(() => ALBUMS.flatMap((a) => a.tracks.filter((t) => favs.includes(tid(a, t))).map((t) => [a, t] as [Album, Track])), [favs]);
  const rows: [Album, Track][] = album ? album.tracks.map((t) => [album, t]) : list ? list.picks.map(([id, i]) => { const a = ALBUMS.find((x) => x.id === id)!; return [a, a.tracks[i]]; }) : [];

  const TrackRow = ({ a, t, showArt }: { a: Album; t: Track; showArt?: boolean }) => {
    const on = nowTitle === t.title; const fav = favs.includes(tid(a, t));
    return (
      <div className="flex items-center gap-6 border-b border-white/8" style={{ minHeight: 104 }}>
        <button onClick={() => onPlay(a, t)} className="flex-1 flex items-center gap-6 text-left py-4 min-w-0">
          {showArt ? <Art src={a.art} hue={a.hue} title="" className="rounded-[14px] shrink-0" style={{ width: 76, height: 76 }} /> : <span className="w-[56px] text-[30px] tabular-nums text-white/45 text-center shrink-0">{on ? '▶' : t.n}</span>}
          <span className="min-w-0"><span className="block text-[34px] truncate" style={{ color: on ? accent : '#fff' }}>{t.title}</span>{showArt && <span className="block text-[26px] text-white/50 truncate">{a.artist}</span>}</span>
        </button>
        <span className="text-[28px] text-white/45 tabular-nums">{fmtSecs(t.secs)}</span>
        <button onClick={() => { cue('tick'); toggleFav(tid(a, t)); }} aria-label="Favourite" className="w-[90px] h-[90px] flex items-center justify-center"><Heart on={fav} accent={accent} /></button>
      </div>
    );
  };

  return (
    <div className="absolute inset-0">
      <div ref={scrollRef} className="absolute inset-0 overflow-y-auto pt-10 pb-[200px]" style={{ scrollbarWidth: 'none', touchAction: 'pan-y', scrollBehavior: 'smooth' }} onPointerDown={stop}>
        <p className="text-[34px] font-semibold px-12 mb-4">Playlists for this flight</p>
        <div className="grid grid-cols-3 gap-5 px-12 mb-10">
          {PLAYLISTS.map((p, i) => (
            <button key={p.id} onClick={() => { cue('select'); setList(p); }} className="rounded-[28px] p-7 text-left h-[200px] flex flex-col justify-end" style={{ background: `linear-gradient(150deg, hsl(${[200, 160, 30][i]} 55% 40%), hsl(${[230, 190, 350][i]} 45% 16%))` }}>
              <span className="text-[38px] font-semibold">{p.title}</span><span className="text-[24px] text-white/70">{p.sub}</span>
            </button>))}
        </div>
        {favTracks.length > 0 && (<>
          <p className="text-[34px] font-semibold px-12 mb-2">Favourite songs</p>
          <div className="px-12 mb-10">{favTracks.slice(0, 4).map(([a, t]) => <TrackRow key={tid(a, t)} a={a} t={t} showArt />)}</div>
        </>)}
        <p className="text-[34px] font-semibold px-12 mb-4">Albums</p>
        <div className="grid grid-cols-3 gap-6 px-12">
          {ALBUMS.map((a) => (
            <button key={a.id} onClick={() => { cue('select'); setAlbum(a); }} className="text-left">
              <Art src={a.art} hue={a.hue} title={a.title} square className="rounded-[24px]" style={{ width: '100%', aspectRatio: '1', boxShadow: '0 16px 30px rgba(0,0,0,.45)' }} />
              <p className="text-[30px] font-semibold mt-3 truncate">{a.title}</p><p className="text-[26px] text-white/55 truncate">{a.artist}</p>
            </button>))}
        </div>
      </div>

      <AnimatePresence>{(album || list) && (
        <motion.div className="absolute inset-0 z-20 overflow-y-auto px-12 pt-10 pb-[200px]" style={{ background: 'rgba(6,8,12,.97)', scrollbarWidth: 'none' }} onPointerDown={stop}
          initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }} transition={{ type: 'spring', stiffness: 240, damping: 28 }}>
          <button onClick={() => { setAlbum(null); setList(null); }} aria-label="Close" className="absolute right-10 top-10 w-[110px] h-[110px] rounded-full bg-white/10 text-[56px]">×</button>
          <div className="flex gap-10 items-end pr-32">
            {album ? <Art src={album.art} hue={album.hue} title={album.title} square className="rounded-[28px] shrink-0" style={{ width: 320, height: 320 }} />
              : <div className="rounded-[28px] shrink-0 w-[320px] h-[320px] flex items-center justify-center" style={{ background: `linear-gradient(150deg, ${accent}, #111)` }}><MIcon name="music" size={140} /></div>}
            <div className="min-w-0">
              <p className="text-[26px] uppercase tracking-[.2em] text-white/45">{album ? 'Album' : 'Playlist'}</p>
              <p className="text-[56px] font-semibold leading-tight">{album?.title ?? list!.title}</p>
              <p className="text-[32px] text-white/75 mt-1">{album?.artist ?? list!.sub}</p>
              {album && <p className="text-[26px] text-white/50 mt-2">{album.year} · {album.genre} · {album.label} · {album.tracks.length} songs · {fmtMins(Math.round(album.tracks.reduce((s, t) => s + t.secs, 0) / 60))}</p>}
            </div>
          </div>
          <button onClick={() => { const [a, t] = rows[0]; onPlay(a, t); flash(`Playing ${album?.title ?? list!.title}`); }} className="mt-8 mb-4 px-14 py-6 rounded-full text-[36px] font-semibold text-black flex items-center gap-4" style={{ background: accent }}><MIcon name="play" size={44} />Play</button>
          {rows.map(([a, t]) => <TrackRow key={tid(a, t)} a={a} t={t} showArt={!album} />)}
        </motion.div>)}
      </AnimatePresence>
    </div>
  );
}

/* =====================================================================================
   STANDBY — true-black night light (like a phone on its side). Turn the ring / tap dots to change face.
   ===================================================================================== */
export function Standby({ night, eta, arrival, onWake }: { night: boolean; eta: string; arrival: string; onWake: () => void }) {
  const [face, setFace] = useState(0);
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const ink = night ? 'hsl(0 80% 45%)' : 'rgba(255,255,255,.85)';
  const dim = night ? 'hsl(0 70% 32%)' : 'rgba(255,255,255,.45)';
  const hm = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '');
  const date = now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  const h = now.getHours() % 12, m = now.getMinutes(), s = now.getSeconds();
  return (
    <motion.div className="absolute inset-0 z-[60] bg-black flex flex-col items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}
      onClick={onWake} onWheel={(e) => { e.stopPropagation(); setFace((f) => (f + (e.deltaY > 0 ? 1 : 2)) % 3); }}>
      <AnimatePresence mode="wait">
        <motion.div key={face} className="flex flex-col items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
          {face === 0 && (<>
            <p className="font-semibold tabular-nums leading-none" style={{ fontSize: 420, color: ink, letterSpacing: '-.04em' }}>{hm}</p>
            <p className="text-[56px] mt-6" style={{ color: dim }}>{date}</p>
          </>)}
          {face === 1 && (
            <svg width="860" height="860" viewBox="-100 -100 200 200">
              {Array.from({ length: 12 }).map((_, i) => <line key={i} x1="0" y1="-92" x2="0" y2={i % 3 ? -86 : -80} stroke={i % 3 ? dim : ink} strokeWidth={i % 3 ? 1.2 : 2.4} transform={`rotate(${i * 30})`} />)}
              <line x1="0" y1="8" x2="0" y2="-50" stroke={ink} strokeWidth="4.5" strokeLinecap="round" transform={`rotate(${h * 30 + m / 2})`} />
              <line x1="0" y1="10" x2="0" y2="-76" stroke={ink} strokeWidth="3" strokeLinecap="round" transform={`rotate(${m * 6})`} />
              <line x1="0" y1="14" x2="0" y2="-84" stroke={night ? 'hsl(0 90% 55%)' : 'hsl(28 95% 60%)'} strokeWidth="1.2" transform={`rotate(${s * 6})`} />
              <circle r="3.5" fill={ink} />
            </svg>
          )}
          {face === 2 && (<>
            <p className="text-[44px] uppercase tracking-[.25em]" style={{ color: dim }}>Landing in</p>
            <p className="font-semibold tabular-nums leading-none mt-4" style={{ fontSize: 300, color: ink }}>{eta.slice(0, -3)}</p>
            <p className="text-[56px] mt-8" style={{ color: dim }}>London · arrive {arrival}</p>
          </>)}
        </motion.div>
      </AnimatePresence>
      <div className="absolute flex gap-8" style={{ bottom: 260 }} onClick={(e) => e.stopPropagation()}>
        {[0, 1, 2].map((i) => <button key={i} aria-label={`Face ${i + 1}`} onClick={() => setFace(i)} className="w-[90px] h-[90px] flex items-center justify-center"><span className="block rounded-full" style={{ width: 22, height: 22, background: i === face ? ink : dim, opacity: i === face ? 1 : 0.5 }} /></button>)}
      </div>
      <p className="absolute text-[34px]" style={{ bottom: 170, color: dim }}>Tap anywhere to wake</p>
    </motion.div>
  );
}

/* ---------- Wake alarm: gentle shake + chime, 1 h before landing ---------- */
export function WakeAlarm({ accent, onUp, onSnooze }: { accent: string; onUp: () => void; onSnooze: () => void }) {
  return (
    <motion.div className="absolute inset-0 z-[70] flex flex-col items-center justify-center text-center px-20" style={{ background: 'radial-gradient(circle at 50% 40%, hsl(35 70% 22%), #000 70%)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -14, 14, -10, 10, 0] }} transition={{ opacity: { duration: 0.6 }, x: { duration: 0.6, repeat: 4, repeatDelay: 1.6 } }}>
      <span style={{ color: accent }}><MIcon name="sun" size={180} w={1.2} /></span>
      <p className="text-[96px] font-semibold mt-8">Good morning</p>
      <p className="text-[48px] text-white/75 mt-4 leading-snug">Landing in about 1 hour.<br />Breakfast is on its way.</p>
      <div className="flex flex-col gap-6 mt-16 w-full max-w-[900px]">
        <button onClick={onUp} className="py-10 rounded-full text-[48px] font-semibold text-black" style={{ background: accent }}>I&apos;m up</button>
        <button onClick={onSnooze} className="py-9 rounded-full text-[42px] bg-white/10">10 more minutes</button>
      </div>
    </motion.div>
  );
}

/* ---------- pod light scenes ---------- */
export const SCENES: { id: string; label: string; hue: number; level: number }[] = [
  { id: 'read', label: 'Reading', hue: 42, level: 70 },
  { id: 'dine', label: 'Dinner', hue: 30, level: 45 },
  { id: 'movie', label: 'Movie', hue: 225, level: 12 },
  { id: 'sunset', label: 'Sunset', hue: 14, level: 35 },
  { id: 'stars', label: 'Night sky', hue: 240, level: 6 },
  { id: 'wake', label: 'Wake-up', hue: 46, level: 55 },
];

export function useScroller(ref: React.RefObject<HTMLDivElement | null>) {
  return (d: 1 | -1) => { const el = ref.current; if (!el) return false; const before = el.scrollTop; el.scrollBy({ top: d * 360 }); return before !== el.scrollTop || (d > 0 ? before + el.clientHeight < el.scrollHeight : before > 0); };
}
export const STAGE_WH = { W, H };
export const usePlainRef = () => useRef<HTMLDivElement | null>(null);
