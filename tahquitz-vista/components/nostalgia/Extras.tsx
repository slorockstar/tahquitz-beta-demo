'use client';
// Nostalgia extras that sit on top of the shared handset:
//  • Loader     — the brick 727 builds itself while a hand-written counter rolls, then the polybag rips open.
//  • ClaySaver  — after a quiet spell, a clay 727 bobs across plasticine clouds at 12 fps. Tap to shoo it.
//  • Stickers   — a sticker sheet you peel from and stick anywhere; enamel pins you earn go on the corkboard.
//  • useWarp    — scrolling bends reality a little: tiles lean and stretch with scroll speed, then spring back.
//  • Doodle     — hand-drawn arrows / underlines / circles that "boil" like a flipbook.
import { useEffect, useRef, useState } from 'react';
import s from './nostalgia.module.css';
import LegoPlane, { BRICK_COUNT } from './LegoPlane';

const buzz = (p: number | number[] = 8) => { try { navigator.vibrate?.(p as any); } catch {} };
export const IMG = (n: string) => `/handset/nostalgia/${n}`;

/* ---------------- loader ---------------- */
export function Loader() {
  const [p, setP] = useState(0);
  const [phase, setPhase] = useState<'build' | 'rip' | 'done'>('build');
  useEffect(() => {
    if (sessionStorage.getItem('nostLoaded')) { setPhase('done'); return; }
    const t0 = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const v = Math.min(1, (now - t0) / 3200); setP(v);
      if (v < 1) raf = requestAnimationFrame(tick);
      else { buzz([10, 40, 20]); setTimeout(() => setPhase('rip'), 500); setTimeout(() => { setPhase('done'); sessionStorage.setItem('nostLoaded', '1'); }, 1400); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  if (phase === 'done') return null;
  return (
    <div className={`${s.loader} ${phase === 'rip' ? s.rip : ''}`} onClick={() => { setPhase('done'); sessionStorage.setItem('nostLoaded', '1'); }}>
      <span className={s.bagL} /><span className={s.bagR} />
      <div className={s.loaderInner}>
        <div className={s.kitTag}><b>Kranich Collector’s Kit</b><span>No. 1560 · First Class · est. 1972</span></div>
        <LegoPlane progress={p} className={s.loaderPlane} />
        <div className={s.counter}><b>{String(Math.round(p * BRICK_COUNT)).padStart(3, '0')}</b><span>/ {BRICK_COUNT} pcs</span></div>
        <div className={s.hand}>laying out your flight, brick by brick…</div>
      </div>
    </div>
  );
}

/* ---------------- claymation screensaver ---------------- */
export function ClaySaver({ after = 30000 }: { after?: number }) {
  const [on, setOn] = useState(false);
  const [bye, setBye] = useState(false);
  useEffect(() => {
    let t: any;
    const reset = () => { clearTimeout(t); t = setTimeout(() => setOn(true), after); };
    reset();
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => window.addEventListener(e, reset, { passive: true }));
    return () => { clearTimeout(t); ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(e => window.removeEventListener(e, reset)); };
  }, [after]);
  if (!on) return null;
  return (
    <div className={`${s.saver} ${bye ? s.saverBye : ''}`} onPointerDown={e => { e.stopPropagation(); setBye(true); buzz([6, 30, 12]); setTimeout(() => { setOn(false); setBye(false); }, 650); }}>
      <img className={s.saverClouds} src={IMG('clay_clouds.jpg')} alt="" />
      <img className={s.saverClouds2} src={IMG('clay_clouds.jpg')} alt="" />
      <img className={s.saverPlane} src={IMG('clay_plane.jpg')} alt="A clay Lufthansa jet" />
      <div className={s.saverNote}>Still with us, Herr Kovach?<br /><span>tap anywhere · the plane will move along</span></div>
    </div>
  );
}

/* ---------------- stickers & pins ---------------- */
export const STICKERS = ['sticker_crane', 'sticker_cloud', 'sticker_nyc', 'sticker_suitcase', 'sticker_firstclass'];
export const PINS: Record<string, { img: string; name: string; how: string }> = {
  wings: { img: 'pin_wings', name: 'Wings, 1972 issue', how: 'Built the 727' },
  captain: { img: 'pin_captain', name: 'Captain’s cap', how: 'First feature aboard' },
  deutsch: { img: 'pin_deutsch', name: 'Sprachdiplom', how: 'Five right in Deutschstunde' },
};
type Placed = { id: number; n: string; x: number; y: number; r: number };

export function usePins() {
  const [pins, setPins] = useState<string[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  useEffect(() => { try { setPins(JSON.parse(localStorage.getItem('nostPins') || '[]')); } catch {} }, []);
  const earn = (k: string) => setPins(p => {
    if (p.includes(k)) return p;
    const n = [...p, k]; localStorage.setItem('nostPins', JSON.stringify(n)); setFresh(k); buzz([10, 40, 10, 40, 30]); setTimeout(() => setFresh(null), 3200); return n;
  });
  return { pins, fresh, earn };
}

export function PinToast({ k }: { k: string | null }) {
  if (!k) return null; const p = PINS[k];
  return (
    <div className={s.pinToast}>
      <img src={IMG(p.img + '.png')} alt="" />
      <div><span className={s.hand}>for your lapel</span><b>{p.name}</b><i>{p.how}</i></div>
    </div>
  );
}

export function Stickers() {
  const [open, setOpen] = useState(false);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const drag = useRef<{ id: number; dx: number; dy: number; t: any; moved: boolean } | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => { try { setPlaced(JSON.parse(localStorage.getItem('nostStickers') || '[]')); } catch {} }, []);
  const save = (p: Placed[]) => { setPlaced(p); localStorage.setItem('nostStickers', JSON.stringify(p)); };
  const local = (x: number, y: number) => { const r = layer.current!.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; };

  const startNew = (n: string, e: React.PointerEvent) => {
    e.stopPropagation(); const l = local(e.clientX, e.clientY);
    const it: Placed = { id: Date.now(), n, x: l.x, y: l.y, r: Math.round((Math.random() - 0.5) * 24) };
    save([...placed, it]); setOpen(false); buzz(10);
    drag.current = { id: it.id, dx: 0, dy: 0, t: 0, moved: true };
    (layer.current as any).setPointerCapture?.(e.pointerId);
  };
  return (
    <>
      <div ref={layer} className={s.stickerLayer}
        onPointerMove={e => { const d = drag.current; if (!d) return; d.moved = true; clearTimeout(d.t); const l = local(e.clientX, e.clientY); setPlaced(p => p.map(q => (q.id === d.id ? { ...q, x: l.x - d.dx, y: l.y - d.dy } : q))); }}
        onPointerUp={() => { if (drag.current) { clearTimeout(drag.current.t); drag.current = null; save(placed); buzz(6); } }}>
        {placed.map(p => (
          <img key={p.id} src={IMG(p.n + '.png')} alt="" className={s.placed} style={{ left: p.x, top: p.y, rotate: `${p.r}deg` }}
            onPointerDown={e => {
              e.stopPropagation(); (e.currentTarget.parentElement as any).setPointerCapture?.(e.pointerId);
              const l = local(e.clientX, e.clientY);
              const d = { id: p.id, dx: l.x - p.x, dy: l.y - p.y, moved: false, t: 0 as any };
              d.t = setTimeout(() => { if (!d.moved) { save(placed.filter(q => q.id !== p.id)); buzz([4, 20, 4]); drag.current = null; } }, 600); // hold to peel off
              drag.current = d;
            }} />
        ))}
      </div>
      <button id="sticker-sheet" className={`${s.tagBtn} ${open ? s.tagOpen : ''}`} onPointerDown={e => e.stopPropagation()} onClick={() => { setOpen(o => !o); buzz(); }}>
        <span className={s.tagHole} />Stickers
      </button>
      {open && (
        <div className={s.sheet} onPointerDown={e => e.stopPropagation()}>
          <div className={s.hand}>peel one off · drag it anywhere · hold to remove</div>
          <div className={s.sheetRow}>
            {STICKERS.map(n => <img key={n} src={IMG(n + '.png')} alt="" onPointerDown={e => startNew(n, e)} />)}
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------- scroll warp ---------------- */
export function useWarp(ref: React.RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current; if (!el || !on) return;
    let last = el.scrollTop, lt = performance.now(), w = 0, target = 0, raf = 0;
    const onScroll = () => { const now = performance.now(); const v = (el.scrollTop - last) / Math.max(1, now - lt); last = el.scrollTop; lt = now; target = Math.max(-1, Math.min(1, v * 0.5)); };
    const tick = () => { w += (target - w) * 0.18; target *= 0.86; el.style.setProperty('--w', w.toFixed(3)); el.style.setProperty('--sy', String(el.scrollTop)); raf = requestAnimationFrame(tick); };
    el.addEventListener('scroll', onScroll, { passive: true }); raf = requestAnimationFrame(tick);
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [ref, on]);
}

/* ---------------- hand-drawn doodles ---------------- */
export function Doodle({ kind, className }: { kind: 'underline' | 'arrow' | 'circle' | 'star' | 'loop'; className?: string }) {
  const d = {
    underline: 'M4 14 C 40 6, 90 18, 150 8 S 210 12, 236 6',
    arrow: 'M6 40 C 30 10, 70 6, 104 20 M92 8 L106 20 L90 30',
    circle: 'M60 8 C 100 6, 116 40, 96 62 C 74 84, 22 80, 10 52 C 0 28, 26 6, 64 10',
    star: 'M30 4 L37 22 L56 24 L41 36 L46 55 L30 44 L14 55 L19 36 L4 24 L23 22 Z',
    loop: 'M4 30 C 40 30, 50 4, 30 6 C 10 8, 20 40, 60 30 S 110 10, 120 30',
  }[kind];
  const vb = { underline: '0 0 240 22', arrow: '0 0 112 46', circle: '0 0 120 90', star: '0 0 60 60', loop: '0 0 124 44' }[kind];
  return <svg viewBox={vb} className={`${s.doodle} ${className ?? ''}`} aria-hidden><path d={d} /></svg>;
}
