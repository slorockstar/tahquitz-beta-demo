'use client';
// HoloMap — the Google map under the globe. It is created early, hidden, while you zoom the globe (so tiles are already
// loaded), then cross-fades in exactly when the globe hands over, and flies down to the Hamburg Convention Center (CCH).
// The dial keeps zooming (one level per click); zoom back out past country level to return to the globe.
import { useEffect, useRef, useState } from 'react';
import { loadMaps } from '@/components/pulse/StreetMap';

export const CCH = { lat: 53.5617, lng: 9.9850 };

export default function HoloMap({ start, nudge, active, onExit }: { start: { lat: number; lng: number }; nudge: { n: number; k: number }; active: boolean; onExit: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(false); const userTook = useRef(false); const timers = useRef<any[]>([]); const flown = useRef(false);
  const clearT = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const leave = () => { if (left.current) return; left.current = true; clearT(); setLeaving(true); setTimeout(onExit, 500); };

  // build the map right away (hidden) so it's warm by the time the globe hands over
  useEffect(() => {
    let off = false;
    (window as any).gm_authFailure = () => setErr(true);
    loadMaps().then(gm => {
      if (off || !box.current) return;
      const m = new gm.Map(box.current, { center: start, zoom: 4, mapTypeId: 'hybrid', disableDefaultUI: true, gestureHandling: 'greedy', backgroundColor: '#020a26', keyboardShortcuts: false, isFractionalZoomEnabled: true });
      map.current = m;
      new gm.Marker({ position: CCH, map: m, icon: { path: gm.SymbolPath.CIRCLE, scale: 8, fillColor: '#00AFCB', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } });
      m.addListener('tilesloaded', () => setReady(true));
      m.addListener('zoom_changed', () => { if (userTook.current && (m.getZoom() ?? 10) <= 4.6) leave(); });
      const takeOver = () => { if (!userTook.current) { userTook.current = true; clearT(); } };
      ['dragstart', 'mousedown'].forEach(ev => m.addListener(ev, takeOver)); box.current.addEventListener('touchstart', takeOver, { passive: true }); box.current.addEventListener('wheel', takeOver, { passive: true });
    }).catch(() => setErr(true));
    return () => { off = true; clearT(); };
  }, []);

  // when the globe hands over: a smooth, continuous flight (small zoom steps every frame-ish) toward CCH
  useEffect(() => {
    const m = map.current; if (!active || !m || flown.current) return; flown.current = true;
    const z0 = 4, z1 = 17, steps = 70, c0 = start;
    for (let i = 1; i <= steps; i++) timers.current.push(setTimeout(() => {
      if (userTook.current) return; const k = i / steps, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const ce = Math.min(1, e * 1.6);
      m.moveCamera ? m.moveCamera({ center: { lat: c0.lat + (CCH.lat - c0.lat) * ce, lng: c0.lng + (CCH.lng - c0.lng) * ce }, zoom: z0 + (z1 - z0) * e })
        : (m.setCenter({ lat: c0.lat + (CCH.lat - c0.lat) * ce, lng: c0.lng + (CCH.lng - c0.lng) * ce }), m.setZoom(Math.round(z0 + (z1 - z0) * e)));
    }, 250 + i * 60));
    timers.current.push(setTimeout(() => { if (!userTook.current) { m.setTilt?.(45); m.setHeading?.(25); } }, 250 + steps * 60 + 200));
  }, [active, ready]);

  useEffect(() => { const m = map.current; if (!m || !nudge.k) return; userTook.current = true; clearT(); m.setZoom(Math.max(2, Math.min(21, (m.getZoom() ?? 10) + nudge.n))); }, [nudge.k]);

  const show = active && !leaving && (ready || err);
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 5, borderRadius: 'inherit', overflow: 'hidden', opacity: show ? 1 : 0, transform: show ? 'scale(1)' : 'scale(.94)', filter: show ? 'none' : 'blur(6px)',
      transition: 'opacity .7s ease, transform .9s cubic-bezier(.2,.8,.2,1), filter .7s ease', pointerEvents: show ? 'auto' : 'none' }}
      onPointerDown={e => e.stopPropagation()}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      {err && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', font: '600 14px Helvetica Neue, Helvetica, Arial', padding: 30, textAlign: 'center' }}>Map unavailable</div>}
    </div>
  );
}
