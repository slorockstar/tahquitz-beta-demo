'use client';
// Realistic orthographic globe (Natural Earth 50m land via world-atlas) for the Basic handset.
// Live day/night terminator, great-circle FRA→JFK, plane, journey moments.
// Gestures: drag to spin (springs back to the plane), pinch to zoom down to "below you", long-press a moment to peek.
import { useEffect, useRef } from 'react';
import { geoOrthographic, geoPath, geoInterpolate, geoCircle, geoGraticule10, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import land50 from 'world-atlas/land-50m.json';

export type LL = [number, number];
export const FRA: LL = [8.57, 50.03];
export const JFK: LL = [-73.78, 40.64];
const route = geoInterpolate(FRA, JFK);
const LAND = feature(land50 as any, (land50 as any).objects.land) as any;
const GRAT = geoGraticule10();

function subsolar(d = new Date()): LL {
  const doy = Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  return [-(h - 12) * 15, 23.44 * Math.sin((2 * Math.PI * (doy - 81)) / 365)];
}

type Props = {
  progress: number; tilt: { x: number; y: number }; moments: { t: number; label: string }[];
  onPeek: (i: number | null, x?: number, y?: number) => void; onZoom?: (z: number) => void;
};

export default function Globe({ progress, tilt, moments, onPeek, onZoom }: Props) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ rot: [0, 0] as [number, number], off: [0, 0] as [number, number], zoom: 1, zoomT: 1, idle: 0,
    pts: new Map<number, { x: number; y: number }>(), d0: 0, z0: 1, last: { x: 0, y: 0 }, press: 0 as any, moved: 0, peeking: false });
  const props = useRef({ progress, tilt, moments, onZoom });
  props.current = { progress, tilt, moments, onZoom };

  useEffect(() => {
    const c = cv.current!; const ctx = c.getContext('2d')!;
    let raf = 0;
    const proj = geoOrthographic().clipAngle(90).precision(0.3);
    const path = geoPath(proj, ctx);
    const draw = () => {
      const s = st.current, { progress: p, tilt: t, moments: ms } = props.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = c.clientWidth, H = c.clientHeight;
      if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const plane = route(p) as LL;
      // spring the camera back to the plane when idle; tilt nudges the view (parallax)
      if (performance.now() - s.idle > 2500) { s.off[0] *= 0.94; s.off[1] *= 0.94; }
      s.zoom += (s.zoomT - s.zoom) * 0.15;
      const target: [number, number] = [-plane[0] + s.off[0] - t.y * 0.3, -plane[1] + 18 / s.zoom + s.off[1] + t.x * 0.2];
      s.rot[0] += (target[0] - s.rot[0]) * 0.12; s.rot[1] += (target[1] - s.rot[1]) * 0.12;
      const R = Math.min(W, H) * 0.46 * s.zoom;
      proj.scale(R).translate([W / 2, H / 2 + (s.zoom - 1) * 10]).rotate([s.rot[0], s.rot[1], 0]);

      // atmosphere
      const glow = ctx.createRadialGradient(W / 2, H / 2, R * 0.95, W / 2, H / 2, R * 1.12);
      glow.addColorStop(0, 'rgba(120,180,255,.35)'); glow.addColorStop(1, 'rgba(120,180,255,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(W / 2, H / 2 + (s.zoom - 1) * 10, R * 1.12, 0, 7); ctx.fill();
      // ocean
      const oc = ctx.createRadialGradient(W / 2 - R * 0.35, H / 2 - R * 0.4, R * 0.1, W / 2, H / 2, R);
      oc.addColorStop(0, '#2c6fd1'); oc.addColorStop(0.6, '#0e3a8c'); oc.addColorStop(1, '#061a4d');
      ctx.beginPath(); path({ type: 'Sphere' } as any); ctx.fillStyle = oc; ctx.fill();
      ctx.beginPath(); path(GRAT); ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 0.6; ctx.stroke();
      // land
      ctx.beginPath(); path(LAND);
      const lg = ctx.createLinearGradient(0, H / 2 - R, 0, H / 2 + R);
      lg.addColorStop(0, '#eef4fb'); lg.addColorStop(0.35, '#c9d9c4'); lg.addColorStop(1, '#8fa98a');
      ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.5; ctx.stroke();
      // night side
      const sun = subsolar();
      ctx.beginPath(); path(geoCircle().center([sun[0] + 180, -sun[1]]).radius(90)());
      ctx.fillStyle = 'rgba(3,10,40,.55)'; ctx.fill();
      ctx.beginPath(); path(geoCircle().center([sun[0] + 180, -sun[1]]).radius(84)());
      ctx.fillStyle = 'rgba(3,10,40,.25)'; ctx.fill();
      // route
      const seg = (a: number, b: number) => ({ type: 'LineString', coordinates: Array.from({ length: 41 }, (_, i) => route(a + (b - a) * (i / 40))) });
      ctx.setLineDash([2, 6]); ctx.beginPath(); path(seg(p, 1) as any); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.stroke();
      ctx.setLineDash([]); ctx.beginPath(); path(seg(0, p) as any); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
      // moments
      const front = (ll: LL) => geoDistance(ll, [-s.rot[0], -s.rot[1]]) < Math.PI / 2;
      ctx.font = '600 10px Helvetica Neue, Helvetica, Arial'; ctx.textAlign = 'center';
      ms.forEach(m => {
        const ll = route(m.t) as LL; if (!front(ll)) return;
        const [x, y] = proj(ll)!; const past = m.t < p;
        ctx.globalAlpha = past ? 0.4 : 1;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = '#061a4d'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillText(m.label, x, y - 11);
        ctx.globalAlpha = 1;
      });
      // airports
      ([[FRA, 'FRA'], [JFK, 'JFK']] as [LL, string][]).forEach(([ll, n]) => {
        if (!front(ll)) return; const [x, y] = proj(ll)!;
        ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.font = '700 12px Helvetica Neue, Helvetica, Arial'; ctx.fillText(n, x, y + 18);
      });
      // plane + halo
      if (front(plane)) {
        const [x, y] = proj(plane)!; const ph = (performance.now() % 2400) / 2400;
        ctx.beginPath(); ctx.arc(x, y, 6 + ph * 18, 0, 7); ctx.fillStyle = `rgba(255,173,0,${0.45 * (1 - ph)})`; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fillStyle = '#ffad00'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    (c as any).__proj = proj;
    return () => cancelAnimationFrame(raf);
  }, []);

  const hit = (x: number, y: number) => {
    const proj = (cv.current as any).__proj; const r = cv.current!.getBoundingClientRect();
    let best = -1, bd = 22;
    props.current.moments.forEach((m, i) => { const q = proj(route(m.t)); if (!q) return; const d = Math.hypot(q[0] - (x - r.left), q[1] - (y - r.top)); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const dist = () => { const [a, b] = [...st.current.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  return (
    <canvas ref={cv} style={{ width: '100%', height: '100%', touchAction: 'none', display: 'block' }}
      onPointerDown={e => {
        e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        const s = st.current; s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); s.idle = performance.now();
        if (s.pts.size === 1) {
          s.last = { x: e.clientX, y: e.clientY }; s.moved = 0;
          const i = hit(e.clientX, e.clientY);
          clearTimeout(s.press);
          if (i >= 0) s.press = setTimeout(() => { s.peeking = true; try { navigator.vibrate?.(18); } catch {} onPeek(i, e.clientX, e.clientY); }, 420);
        }
        if (s.pts.size === 2) { clearTimeout(s.press); s.d0 = dist(); s.z0 = s.zoomT; }
      }}
      onPointerMove={e => {
        const s = st.current; if (!s.pts.has(e.pointerId)) return;
        s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); s.idle = performance.now();
        if (s.pts.size === 2) { s.zoomT = Math.max(1, Math.min(5, s.z0 * (dist() / s.d0))); props.current.onZoom?.(s.zoomT); return; }
        const dx = e.clientX - s.last.x, dy = e.clientY - s.last.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) { s.moved++; if (s.moved > 2) clearTimeout(s.press); }
        if (!s.peeking) { s.off[0] += dx * 0.3 / s.zoom; s.off[1] = Math.max(-60, Math.min(60, s.off[1] - dy * 0.3 / s.zoom)); }
        s.last = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={e => {
        e.stopPropagation(); const s = st.current; s.pts.delete(e.pointerId); clearTimeout(s.press);
        if (s.peeking) { s.peeking = false; onPeek(null); }
      }}
      onPointerCancel={e => { const s = st.current; s.pts.delete(e.pointerId); clearTimeout(s.press); if (s.peeking) { s.peeking = false; onPeek(null); } }}
      onDoubleClick={() => { const s = st.current; s.zoomT = s.zoomT > 1.5 ? 1 : 3; props.current.onZoom?.(s.zoomT); }}
      onWheel={e => { const s = st.current; s.zoomT = Math.max(1, Math.min(5, s.zoomT * (e.deltaY > 0 ? 0.9 : 1.1))); props.current.onZoom?.(s.zoomT); }}
    />
  );
}
