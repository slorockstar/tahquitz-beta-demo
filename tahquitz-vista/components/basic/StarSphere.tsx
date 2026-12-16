'use client';
// StarSphere — abstract flight "map" for the Basic handset.
// A sphere of ~1400 soft star dots on a sunflower (fibonacci) spiral that breathes in waves from the centre.
// The route FRA→JFK is a gold stream of dots; the plane is a glowing star. No continents, just feeling.
// Gestures: drag to turn (springs back to the plane), touch pushes stars aside like liquid,
// pinch / double-tap to dive in, hold a gold moment to peek. Tilt gently turns the sphere.
import { useEffect, useRef } from 'react';
import { feature } from 'topojson-client';
import { geoInterpolate, geoContains, geoOrthographic, geoPath, geoGraticule10 } from 'd3-geo';
import land50 from 'world-atlas/land-50m.json';
const LAND50 = feature(land50 as any, (land50 as any).objects.land) as any;
const GRAT = geoGraticule10();
import land110 from 'world-atlas/land-110m.json';
const LAND = feature(land110 as any, (land110 as any).objects.land) as any;

type LL = [number, number];
const FRA: LL = [8.57, 50.03];
const JFK: LL = [-73.78, 40.64];
const route = geoInterpolate(FRA, JFK);
const N = 2200;
const D = Math.PI / 180;

const vec = ([lon, lat]: LL) => [Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D)];

type Props = {
  progress: number; tilt: { x: number; y: number }; moments: { t: number; label: string }[];
  onPeek: (i: number | null, x?: number, y?: number) => void; onZoom?: (z: number, center?: [number, number]) => void;
  sun?: boolean; // optional: light the globe from where the sun really is right now (night side falls into shadow)
  onSun?: (x: number, y: number, z: number) => void; // where the sun sits relative to the globe on screen (unit dir + depth)
  from?: { ll: LL; label: string }; to?: { ll: LL; label: string }; // optional route (default FRA→JFK)
  zoomTo?: number; // optional external zoom (e.g. a hardware dial)
};

// subsolar point (lon, lat) for a date — declination from day of year, longitude from UTC time
const subsolar = (d: Date): LL => {
  const doy = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const lat = -23.44 * Math.cos((2 * Math.PI / 365) * (doy + 10));
  const h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  let lon = -15 * (h - 12); if (lon < -180) lon += 360; if (lon > 180) lon -= 360;
  return [lon, lat];
};

export default function StarSphere({ progress, tilt, moments, onPeek, onZoom, sun = false, onSun, from, to, zoomTo }: Props) {
  const cv = useRef<HTMLCanvasElement>(null);
  const props = useRef<any>(null);
  const A = from ?? { ll: FRA, label: "FRA" }, B = to ?? { ll: JFK, label: "JFK" };
  const rtKey = `${A.ll}|${B.ll}`; const rtRef = useRef<{ k: string; f: (t: number) => LL } | null>(null);
  if (!rtRef.current || rtRef.current.k !== rtKey) rtRef.current = { k: rtKey, f: (A.ll === FRA && B.ll === JFK ? route : geoInterpolate(A.ll, B.ll)) as any };
  props.current = { progress, tilt, moments, onZoom, sun, onSun, zoomTo, A, B, route: rtRef.current.f };
  const st = useRef({
    yaw: 0, pitch: 0, off: [0, 0], zoom: 1, zoomT: 1, idle: 0, t0: 0,
    finger: null as null | { x: number; y: number }, pts: new Map<number, { x: number; y: number }>(), d0: 0, z0: 1,
    last: { x: 0, y: 0 }, moved: 0, press: 0 as any, peeking: false,
    P: new Float32Array(N * 3), ox: new Float32Array(N), oy: new Float32Array(N), vx: new Float32Array(N), vy: new Float32Array(N),
    land: new Uint8Array(N), tw: new Float32Array(N), meteors: [] as { x: number; y: number; vx: number; vy: number; life: number }[], nextM: 2, settle: 0, spiralUntil: 1.8, wasIn: false,
    sx: new Float32Array(N), sy: new Float32Array(N), delay: new Float32Array(N), mpos: [] as { x: number; y: number; z: number }[],
  });

  useEffect(() => {
    const s = st.current;
    // fibonacci sphere + random scatter start positions for the "gather" intro
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i;
      s.P[i * 3] = Math.cos(th) * r; s.P[i * 3 + 1] = y; s.P[i * 3 + 2] = Math.sin(th) * r;
      const a = Math.random() * 7, d = 1.6 + Math.random() * 2.4;
      s.land[i] = geoContains(LAND, [Math.atan2(s.P[i * 3], s.P[i * 3 + 2]) / D, Math.asin(y) / D]) ? 1 : 0; s.tw[i] = Math.random() * 7;
      s.sx[i] = Math.cos(a) * d; s.sy[i] = Math.sin(a) * d; s.delay[i] = Math.random() * 0.6;
    }
    s.t0 = performance.now();
    const c = cv.current!; const ctx = c.getContext('2d')!;
    let raf = 0;
    const proj = geoOrthographic().clipAngle(90).precision(0.4); const path = geoPath(proj, ctx);
    const draw = (now: number) => {
      const { progress: p, tilt: t, moments: ms } = props.current;
      const route = props.current.route as (t: number) => LL; const { A, B } = props.current;
      if (typeof props.current.zoomTo === "number") s.zoomT = props.current.zoomTo;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = c.clientWidth, H = c.clientHeight;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const time = (now - s.t0) / 1000;

      // camera: face the plane, springs back after a drag; tilt adds a gentle turn
      const plane = route(p) as LL;
      if (now - s.idle > 2200) { s.off[0] *= 0.95; s.off[1] *= 0.95; }
      s.zoom += (s.zoomT - s.zoom) * 0.12;
      const ty = -plane[0] * D + s.off[0] + t.y * 0.006 + Math.sin(time * 0.15) * 0.08;
      const tp = plane[1] * D - 0.35 + s.off[1] + t.x * 0.004;
      s.yaw += (ty - s.yaw) * 0.08; s.pitch += (tp - s.pitch) * 0.08;
      const cy_ = Math.cos(s.yaw), sy_ = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
      const R = Math.min(W, H) * 0.42 * s.zoom, cx = W / 2, cy = H / 2;
      const rot = (x: number, y: number, z: number) => { const x1 = x * cy_ + z * sy_, z1 = -x * sy_ + z * cy_; return [x1, y * cp - z1 * sp, y * sp + z1 * cp]; };
      const SUN = props.current.sun ? vec(subsolar(new Date())) : null; // world-space sun direction

      // soft halo
      const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.35);
      g.addColorStop(0, 'rgba(150,180,255,.10)'); g.addColorStop(0.7, 'rgba(120,150,255,.05)'); g.addColorStop(1, 'rgba(120,150,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.35, 0, 7); ctx.fill();

      // continents emerge after the spiral moment; zooming back out returns to the even spiral first
      if (s.zoomT > 1.3) s.wasIn = true;
      if (s.wasIn && s.zoomT <= 1.05 && s.zoom < 1.15) { s.wasIn = false; s.spiralUntil = time + 1.6; try { navigator.vibrate?.([4, 30, 4]); } catch {} }
      s.settle += ((time < s.spiralUntil ? 0 : 1) - s.settle) * (time < s.spiralUntil ? 0.14 : 0.03);
      const settle = s.settle;
      // zoomed in → a satellite view fades up under the stars; zooming out returns to the stars
      const sat = Math.min(1, Math.max(0, (s.zoom - 1.35) / 0.7));
      if (sat > 0.01) {
        proj.scale(R).translate([cx, cy]).rotate([s.yaw / D, -s.pitch / D, 0]);
        ctx.globalAlpha = sat;
        const oc = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
        oc.addColorStop(0, '#1f5fa8'); oc.addColorStop(0.65, '#0b2f6b'); oc.addColorStop(1, '#04163d');
        ctx.beginPath(); path({ type: 'Sphere' } as any); ctx.fillStyle = oc; ctx.fill();
        ctx.beginPath(); path(LAND50);
        const lg = ctx.createLinearGradient(0, cy - R, 0, cy + R);
        lg.addColorStop(0, '#e9eef2'); lg.addColorStop(0.18, '#7f9468'); lg.addColorStop(0.5, '#5d7a45'); lg.addColorStop(0.75, '#a58a5c'); lg.addColorStop(1, '#6d8150');
        ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.5; ctx.stroke();
        ctx.beginPath(); path(GRAT); ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.stroke();
        // soft drifting clouds
        ctx.save(); ctx.beginPath(); path({ type: 'Sphere' } as any); ctx.clip();
        for (let k = 0; k < 9; k++) {
          const ax = cx + Math.sin(k * 2.3 + time * 0.03) * R * 0.7, ay = cy + Math.cos(k * 1.7) * R * 0.6, rr = R * (0.12 + (k % 3) * 0.05);
          const cg = ctx.createRadialGradient(ax, ay, 0, ax, ay, rr); cg.addColorStop(0, 'rgba(255,255,255,.35)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg; ctx.fillRect(ax - rr, ay - rr, rr * 2, rr * 2);
        }
        // atmosphere rim
        const rim = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R);
        rim.addColorStop(0, 'rgba(140,190,255,0)'); rim.addColorStop(1, 'rgba(140,190,255,.45)');
        ctx.fillStyle = rim; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.restore(); ctx.globalAlpha = 1;
      }
      const starA = Math.pow(1 - sat, 2.5);
      // stars
      ctx.globalCompositeOperation = 'lighter';
      const f = s.finger; const unit = R / 200;
      for (let i = 0; i < N && starA > 0.01; i++) {
        const [x, y, z] = rot(s.P[i * 3], s.P[i * 3 + 1], s.P[i * 3 + 2]);
        if (z < -0.15) continue;
        let px = cx + x * R, py = cy - y * R;
        // intro: gather from scattered stardust
        const e = Math.min(1, Math.max(0, (time - s.delay[i]) / 1.6)); const k = 1 - Math.pow(1 - e, 3);
        if (k < 1) { px = px * k + (cx + s.sx[i] * R) * (1 - k); py = py * k + (cy + s.sy[i] * R) * (1 - k); }
        // liquid push from the finger, with a spring back
        let tx = 0, tyy = 0;
        if (f) { const dx = px - f.x, dy = py - f.y, d = Math.hypot(dx, dy); if (d < 80 && d > 0.1) { const m = (1 - d / 80) * 26; tx = dx / d * m; tyy = dy / d * m; } }
        s.vx[i] = (s.vx[i] + (tx - s.ox[i]) * 0.12) * 0.82; s.vy[i] = (s.vy[i] + (tyy - s.oy[i]) * 0.12) * 0.82;
        s.ox[i] += s.vx[i]; s.oy[i] += s.vy[i];
        // breathing wave from the centre outward
        const ang = Math.acos(Math.max(-1, Math.min(1, z)));
        const wave = Math.sin(time * 1.3 - ang * 4.5);
        const depth = (z + 0.15) / 1.15;
        const L = s.land[i] ? 1 + settle * 0.55 : 1 - settle * 0.45;
        const twinkle = s.land[i] ? 1 : 0.7 + 0.3 * Math.sin(time * 2 + s.tw[i]);
        const r = (0.5 + depth * 1.3) * (1 + wave * 0.32) * L * unit;
        const lit = 1; // globe stays all white; night lives in the background (Pulse)
        ctx.globalAlpha = Math.min(1, (0.18 + depth * 0.75) * (0.75 + wave * 0.25) * L * twinkle) * k * starA * lit;
        ctx.fillStyle = '#eaf0ff';
        ctx.beginPath(); ctx.arc(px + s.ox[i], py + s.oy[i], Math.max(0.35, r), 0, 7); ctx.fill();
      }

      // real sunlight: a black gradient over the night half that turns with the globe
      if (SUN) {
        ctx.globalCompositeOperation = 'source-over';
        const [sx, sy, sz] = rot(SUN[0], SUN[1], SUN[2]); const m = Math.hypot(sx, sy) || 1e-4, ux = sx / m, uy = -sy / m; props.current.onSun?.(ux * m, uy * m, sz);
        const sg = ctx.createLinearGradient(cx - ux * R, cy - uy * R, cx + ux * R, cy + uy * R);
        for (let j = 0; j <= 10; j++) { const u = -1 + j / 5; const d = u * m + Math.sqrt(Math.max(0, 1 - u * u)) * sz; const night = 1 - Math.min(1, Math.max(0, (d + 0.12) / 0.3)); sg.addColorStop(j / 10, `rgba(1,4,14,${(night * 0.78).toFixed(3)})`); }
        if (false) { // warm glow on the sunlit limb
          const lx = cx + ux * R * m * 0.9, ly = cy + uy * R * m * 0.9; const lg2 = ctx.createRadialGradient(lx, ly, 0, lx, ly, R * 0.9);
          lg2.addColorStop(0, `rgba(255,214,150,${(0.16 * (sz + 0.6)).toFixed(3)})`); lg2.addColorStop(1, 'rgba(255,214,150,0)');
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = lg2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
        }
        ctx.globalCompositeOperation = 'lighter';
      }
      // shooting stars: now and then a star breaks free and streaks off
      if (time > s.nextM) {
        s.nextM = time + 1.6 + Math.random() * 2.8;
        const a = Math.random() * 7; s.meteors.push({ x: cx + Math.cos(a) * R * 0.6, y: cy + Math.sin(a) * R * 0.6, vx: Math.cos(a + 0.6) * 240, vy: Math.sin(a + 0.6) * 240, life: 1 });
      }
      s.meteors = s.meteors.filter(m => m.life > 0);
      s.meteors.forEach(m => {
        const dt = 1 / 60; m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt * 0.9;
        const tl = 0.12; const gr = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * tl, m.y - m.vy * tl);
        gr.addColorStop(0, `rgba(235,242,255,${0.9 * m.life})`); gr.addColorStop(1, 'rgba(235,242,255,0)');
        ctx.globalAlpha = 1; ctx.strokeStyle = gr; ctx.lineWidth = 1.6 * unit; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * tl, m.y - m.vy * tl); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${m.life})`; ctx.beginPath(); ctx.arc(m.x, m.y, 1.6 * unit, 0, 7); ctx.fill();
      });

      // gold route stream
      const pos = (ll: LL) => { const v = vec(ll); const [x, y, z] = rot(v[0], v[1], v[2]); return { x: cx + x * R * 1.02, y: cy - y * R * 1.02, z }; };
      for (let j = 0; j <= 80; j++) {
        const u = j / 80; const q = pos(route(u) as LL); if (q.z < 0) continue;
        const flow = u > p ? Math.pow((Math.sin(time * 3 - (u - p) * 40) + 1) / 2, 3) : 0;
        const past = u <= p;
        ctx.globalAlpha = (past ? 0.9 : 0.35 + flow * 0.35) * Math.min(1, time / 1.8);
        ctx.fillStyle = past ? '#ffcf6b' : '#ffe3a6';
        ctx.beginPath(); ctx.arc(q.x, q.y, (past ? 1.8 : 1.2 + flow * 0.8) * unit, 0, 7); ctx.fill();
      }
      // moments (gold rings)
      s.mpos = [];
      ms.forEach((m: { t: number }, i: number) => {
        const q = pos(route(m.t) as LL); s.mpos[i] = q; if (q.z < 0.05) return;
        ctx.globalAlpha = (m.t < p ? 0.45 : 0.95) * Math.min(1, time / 2);
        ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(q.x, q.y, 5 * unit, 0, 7); ctx.stroke();
      });
      // origin / destination stars
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = '600 10px Helvetica Neue, Helvetica, Arial'; ctx.textAlign = 'center';
      ([[A.ll, A.label], [B.ll, B.label]] as [LL, string][]).forEach(([ll, n]) => {
        const q = pos(ll); if (q.z < 0) return;
        ctx.globalAlpha = 0.9 * Math.min(1, time / 2); ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(q.x, q.y, 3 * unit, 0, 7); ctx.fill();
        ctx.globalAlpha *= 0.7; ctx.fillText(n, q.x, q.y + 16);
      });
      // plane: a warm star with a slow pulse
      const q = pos(plane);
      if (q.z > 0) {
                ctx.globalCompositeOperation = 'lighter';
        const hg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 26 * unit);
        hg.addColorStop(0, 'rgba(255,200,110,.9)'); hg.addColorStop(0.3, 'rgba(255,170,60,.35)'); hg.addColorStop(1, 'rgba(255,170,60,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(q.x, q.y, 26 * unit, 0, 7); ctx.fill();
        // pulses travel only forward, along the way you're flying
        for (let k = 0; k < 3; k++) {
          const f = ((now / 2600) + k / 3) % 1; const u = Math.min(1, p + f * 0.18); const sq = pos(route(u) as LL); if (sq.z < 0) continue;
          ctx.globalAlpha = 0.85 * (1 - f); ctx.fillStyle = '#ffd27a';
          ctx.beginPath(); ctx.arc(sq.x, sq.y, (3 - f * 1.6) * unit, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(q.x, q.y, 3.6 * unit, 0, 7); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const local = (e: { clientX: number; clientY: number }) => { const r = cv.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const hit = (x: number, y: number) => { let best = -1, bd = 24; st.current.mpos.forEach((q, i) => { if (!q || q.z < 0.05) return; const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = i; } }); return best; };
  const dist = () => { const [a, b] = [...st.current.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  return (
    <canvas ref={cv} style={{ width: '100%', height: '100%', touchAction: 'none', display: 'block' }}
      onPointerDown={e => {
        e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        const s = st.current; if (e.isPrimary) s.pts.clear(); s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); s.idle = performance.now();
        if (s.pts.size === 1) {
          s.last = { x: e.clientX, y: e.clientY }; s.moved = 0; s.finger = local(e);
          const l = local(e); const i = hit(l.x, l.y); clearTimeout(s.press);
          if (i >= 0) s.press = setTimeout(() => { s.peeking = true; try { navigator.vibrate?.(18); } catch {} onPeek(i, e.clientX, e.clientY); }, 420);
        }
        if (s.pts.size === 2) { clearTimeout(s.press); s.finger = null; s.d0 = dist(); s.z0 = s.zoomT; }
      }}
      onPointerMove={e => {
        const s = st.current; if (!s.pts.has(e.pointerId)) return;
        s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); s.idle = performance.now();
        if (s.pts.size === 2) { s.zoomT = Math.max(1, Math.min(3.5, s.z0 * (dist() / s.d0))); props.current.onZoom?.(s.zoomT, [-s.yaw / D, s.pitch / D]); return; }
        const dx = e.clientX - s.last.x, dy = e.clientY - s.last.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) { s.moved++; if (s.moved > 2) clearTimeout(s.press); }
        if (!s.peeking) { s.off[0] += dx * 0.006 / s.zoom; s.off[1] = Math.max(-1, Math.min(1, s.off[1] + dy * 0.006 / s.zoom)); }
        s.finger = local(e); s.last = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={e => { e.stopPropagation(); const s = st.current; { const l = local(e); const vx = (e.clientX - s.last.x), vy = (e.clientY - s.last.y); if (s.moved > 2) s.meteors.push({ x: l.x, y: l.y, vx: vx * 40 || 200, vy: vy * 40, life: 1 }); } s.pts.delete(e.pointerId); clearTimeout(s.press); s.finger = null; if (s.peeking) { s.peeking = false; onPeek(null); } }}
      onPointerCancel={e => { const s = st.current; s.pts.delete(e.pointerId); clearTimeout(s.press); s.finger = null; if (s.peeking) { s.peeking = false; onPeek(null); } }}
      onDoubleClick={() => { const s = st.current; s.zoomT = s.zoomT > 1.5 ? 1 : 2.6; props.current.onZoom?.(s.zoomT, [-s.yaw / D, s.pitch / D]); }}
      onWheel={e => { const s = st.current; if (!e.ctrlKey) { const l = local(e); if (Math.abs(e.deltaX) + Math.abs(e.deltaY) > 12 && s.meteors.length < 4) s.meteors.push({ x: l.x, y: l.y, vx: -e.deltaX * 8 || 1, vy: -e.deltaY * 8, life: 1 }); return; } s.zoomT = Math.max(1, Math.min(3.5, s.zoomT * (e.deltaY > 0 ? 0.9 : 1.1))); props.current.onZoom?.(s.zoomT, [-s.yaw / D, s.pitch / D]); }}
    />
  );
}
