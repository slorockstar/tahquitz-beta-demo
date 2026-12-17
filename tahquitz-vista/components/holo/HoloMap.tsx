'use client';
// HoloMap — the Google map under the globe. It opens over the plane, then flies down to the
// Hamburg Convention Center (CCH). The dial keeps zooming (one level per click); zoom out far enough to return to the globe.
import { useEffect, useRef, useState } from 'react';
import { loadMaps } from '@/components/pulse/StreetMap';

export const CCH = { lat: 53.5617, lng: 9.9850 };

export default function HoloMap({ start, nudge, onExit }: { start: { lat: number; lng: number }; nudge: { n: number; k: number }; onExit: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false); const userTook = useRef(false); const timersRef = useRef<any[]>([]);
  // leave smoothly: fade the map out, then hand back to the globe (once)
  const leave = () => { if (left.current) return; left.current = true; timersRef.current.forEach(clearTimeout); setLeaving(true); setTimeout(onExit, 450); };

  useEffect(() => {
    let off = false; const timers: any[] = timersRef.current;
    (window as any).gm_authFailure = () => setErr(true);
    loadMaps().then(gm => {
      if (off || !box.current) return;
      const m = new gm.Map(box.current, { center: start, zoom: 4, mapTypeId: 'hybrid', disableDefaultUI: true, gestureHandling: 'greedy', backgroundColor: '#05164D', keyboardShortcuts: false });
      map.current = m;
      new gm.Marker({ position: CCH, map: m, icon: { path: gm.SymbolPath.CIRCLE, scale: 8, fillColor: '#00AFCB', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } });
      m.addListener('tilesloaded', () => setReady(true));
      // zooming back out past country level returns to the globe — but only once the person has taken over
      m.addListener('zoom_changed', () => { if (userTook.current && (m.getZoom() ?? 10) <= 5) leave(); });
      const takeOver = () => { if (!userTook.current) { userTook.current = true; timers.forEach(clearTimeout); } };
      ['dragstart', 'mousedown'].forEach(ev => m.addListener(ev, takeOver)); box.current.addEventListener('touchstart', takeOver, { passive: true }); box.current.addEventListener('wheel', takeOver, { passive: true });
      // the flight down: pan to Hamburg, then step the zoom in so the tiles stream in smoothly
      timers.push(setTimeout(() => m.panTo(CCH), 700));
      [6, 8, 10, 12, 14, 15, 16, 17].forEach((z, i) => timers.push(setTimeout(() => m.setZoom(z), 1500 + i * 650)));
      timers.push(setTimeout(() => { m.setTilt?.(45); m.setHeading?.(25); }, 1500 + 8 * 650));
    }).catch(() => setErr(true));
    return () => { off = true; timers.forEach(clearTimeout); };
  }, []);

  // dial clicks while the map is open → one zoom level each
  useEffect(() => { const m = map.current; if (!m || !nudge.k) return; userTook.current = true; timersRef.current.forEach(clearTimeout); m.setZoom(Math.max(2, Math.min(21, (m.getZoom() ?? 10) + nudge.n))); }, [nudge.k]);

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 5, borderRadius: 'inherit', overflow: 'hidden', background: '#05164D', opacity: leaving ? 0 : ready || err ? 1 : 0, transition: leaving ? 'opacity .45s' : 'opacity .9s' }}
      onPointerDown={e => e.stopPropagation()}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      {err && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', font: '600 14px Helvetica Neue, Helvetica, Arial', padding: 30, textAlign: 'center' }}>Map unavailable</div>}
    </div>
  );
}
