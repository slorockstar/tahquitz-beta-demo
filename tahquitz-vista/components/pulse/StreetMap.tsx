'use client';
// StreetMap — what's under the globe. When you pinch the star globe all the way in, it hands off to a real
// Google map over the plane's position. Keep pinching down to streets; tap "Street View" for 360° photos at the destination.
// Pinch back out past country level and you float back up to the dots.
import { useEffect, useRef, useState } from 'react';

// Browser key (shown to every visitor by design). Restrict it in Google Cloud to https://kovachbeta3.com/* referrers.
const KEY = process.env.NEXT_PUBLIC_GMAPS_KEY || 'AIzaSyAeFpBEF0HE8k9omBUr24MqOsiBkK2Z3iQ';
const DEST = { lat: 40.758, lng: -73.9855 }; // Times Square — Street View at the destination

let loader: Promise<any> | null = null;
export const loadMaps = () => loader ??= new Promise((res, rej) => {
  const w = window as any; if (w.google?.maps) return res(w.google.maps);
  w.__gmReady = () => res(w.google.maps);
  const s = document.createElement('script'); s.async = true; s.onerror = rej;
  s.src = `https://maps.googleapis.com/maps/api/js?key=${KEY}&callback=__gmReady&v=weekly`;
  document.head.appendChild(s);
});

export default function StreetMap({ center, plane, onExit }: { center: { lat: number; lng: number }; plane?: { lat: number; lng: number }; onExit: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pano = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const [err, setErr] = useState(false);
  const [street, setStreet] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let off = false;
    loadMaps().then(gm => {
      if (off || !box.current) return;
      const m = new gm.Map(box.current, { center, zoom: 6, mapTypeId: 'hybrid', disableDefaultUI: true, gestureHandling: 'greedy', backgroundColor: '#05164D', tilt: 45, heading: 0 });
      map.current = m;
      new gm.Marker({ position: plane ?? center, map: m, icon: { path: gm.SymbolPath.CIRCLE, scale: 7, fillColor: '#ffad00', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 } });
      m.addListener('tilesloaded', () => setShown(true));
      // zoom back out far enough → return to the globe
      m.addListener('zoom_changed', () => { if (m.getZoom() < 3) onExit(); });
      // gm_authFailure fires when the key isn't allowed to use Maps
      (window as any).gm_authFailure = () => setErr(true);
    }).catch(() => setErr(true));
    return () => { off = true; };
  }, []);

  const openStreet = (pos: { lat: number; lng: number }) => loadMaps().then(gm => {
    setStreet(true);
    requestAnimationFrame(() => { new gm.StreetViewPanorama(pano.current, { position: pos, pov: { heading: 30, pitch: 5 }, disableDefaultUI: true, motionTracking: true, motionTrackingControl: false, linksControl: true }); });
  });

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 6, background: '#05164D', opacity: shown || err ? 1 : 0, transition: 'opacity .8s', borderRadius: 'inherit', overflow: 'hidden' }}
      onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />
      {street && <div ref={pano} style={{ position: 'absolute', inset: 0, zIndex: 2 }} />}
      {err && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', font: '600 14px Helvetica Neue, Helvetica, Arial', textAlign: 'center', padding: 30, zIndex: 3 }}>
        Map unavailable — enable “Maps JavaScript API” and “Street View” for this key in Google Cloud.</div>}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 18, display: 'flex', justifyContent: 'center', gap: 10, zIndex: 4 }}>
        <button id="map-back" onClick={() => street ? setStreet(false) : onExit()} style={pill(false)}>{street ? 'Map' : 'Globe'}</button>
        {!street && <button id="map-street-here" onClick={() => { const c = map.current?.getCenter(); openStreet(c ? { lat: c.lat(), lng: c.lng() } : DEST); }} style={pill(false)}>Street View here</button>}
        {!street && <button id="map-street-dest" onClick={() => openStreet(DEST)} style={pill(true)}>New York</button>}
      </div>
    </div>
  );
}
const pill = (on: boolean): React.CSSProperties => ({ border: 0, borderRadius: 999, padding: '10px 16px', font: '600 12px Helvetica Neue, Helvetica, Arial', letterSpacing: '.04em', background: on ? '#00AFCB' : 'rgba(5,22,77,.82)', color: on ? '#05164D' : '#fff', boxShadow: '0 8px 20px -8px rgba(0,0,0,.6)', backdropFilter: 'blur(8px)', touchAction: 'manipulation' });
