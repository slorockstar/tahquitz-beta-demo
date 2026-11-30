'use client';
import React, { useEffect, useRef } from 'react';

/* =========================================================
   Globe — PLACEHOLDER for the Lufthansa Niceview moving map.
   Canvas orthographic globe: dot-matrix land, live day/night line,
   great-circle route, plane, sample POIs. Eases toward a target and
   can spin slowly (ambient). 6-bit safe: flat tones, 2-stop gradients.
   ========================================================= */
export type LL = [number, number]; // [lon, lat]
export const LAX: LL = [-118.4, 33.94];
export const LHR: LL = [-0.46, 51.47];

export type POI = { name: string; ll: LL; blurb: string; side: 'Left' | 'Right'; t: number };
export const POIS: POI[] = [
  { name: 'Las Vegas', ll: [-115.15, 36.17], blurb: 'Neon city in the Mojave Desert.', side: 'Right', t: 0.05 },
  { name: 'Grand Canyon', ll: [-112.1, 36.1], blurb: '1.8 km deep, carved by the Colorado River.', side: 'Right', t: 0.08 },
  { name: 'Yellowstone', ll: [-110.6, 44.4], blurb: 'The world\u2019s first national park. Old Faithful erupts every ~90 min.', side: 'Left', t: 0.17 },
  { name: 'Hudson Bay', ll: [-85, 58], blurb: 'An inland sea the size of Western Europe.', side: 'Right', t: 0.38 },
  { name: 'Baffin Island', ll: [-68, 66], blurb: 'Fifth-largest island on Earth. Home of the Inuit community of Iqaluit.', side: 'Left', t: 0.5 },
  { name: 'Greenland Ice Sheet', ll: [-44, 65], blurb: 'Ice up to 3 km thick, covering 80% of the island.', side: 'Left', t: 0.62 },
  { name: 'Reykjav\u00edk', ll: [-21.9, 64.1], blurb: 'The world\u2019s northernmost capital.', side: 'Left', t: 0.76 },
  { name: 'Faroe Islands', ll: [-7, 62], blurb: '18 volcanic islands between Iceland and Norway.', side: 'Left', t: 0.86 },
  { name: 'Edinburgh', ll: [-3.19, 55.95], blurb: 'Castle on an extinct volcano.', side: 'Left', t: 0.93 },
  { name: 'London', ll: [-0.13, 51.5], blurb: 'Your destination. Welcome to Heathrow.', side: 'Right', t: 1 },
];

// very low-detail coastlines — enough to read as a globe
const LAND: LL[][] = [
  [[-168, 66], [-140, 70], [-110, 72], [-85, 70], [-80, 63], [-65, 60], [-55, 52], [-66, 45], [-75, 38], [-81, 30], [-80, 25], [-90, 29], [-97, 26], [-105, 20], [-95, 16], [-85, 10], [-79, 8], [-90, 15], [-105, 22], [-112, 30], [-118, 34], [-124, 40], [-124, 48], [-135, 58], [-150, 60], [-165, 62]],
  [[-95, 62], [-80, 52], [-90, 57]],
  [[-80, 73], [-62, 67], [-75, 62], [-90, 68]],
  [[-55, 60], [-43, 60], [-20, 70], [-20, 82], [-60, 82], [-70, 76], [-55, 68]],
  [[-80, 10], [-60, 10], [-50, 0], [-35, -7], [-40, -22], [-58, -38], [-68, -55], [-75, -50], [-72, -30], [-80, -5]],
  [[-10, 36], [-9, 43], [-2, 48], [5, 54], [8, 57], [5, 62], [15, 69], [28, 71], [40, 67], [60, 70], [80, 73], [110, 77], [140, 72], [170, 70], [180, 66], [160, 60], [140, 52], [130, 42], [122, 30], [110, 20], [105, 10], [100, 14], [92, 22], [80, 10], [72, 20], [60, 25], [50, 30], [35, 36], [27, 40], [20, 40], [12, 44], [5, 43], [-5, 36]],
  [[-17, 15], [-10, 30], [10, 37], [32, 31], [43, 12], [51, 11], [40, -15], [32, -28], [20, -35], [12, -18], [9, 4], [-8, 5]],
  [[114, -22], [130, -12], [142, -11], [153, -27], [146, -39], [135, -35], [115, -34]],
  [[-5.5, 50], [1.5, 51], [-1.5, 55.5], [-5, 58.5], [-6.5, 55]],
  [[-10, 51.5], [-6, 52], [-6, 55], [-10, 54]],
  [[-24, 63.5], [-14, 64], [-14, 66.3], [-22, 66.5]],
  [[130, 31], [141, 36], [142, 45], [136, 36]],
];

const rad = Math.PI / 180;
const vec = ([lo, la]: LL) => [Math.cos(la * rad) * Math.cos(lo * rad), Math.cos(la * rad) * Math.sin(lo * rad), Math.sin(la * rad)];
const toLL = (v: number[]): LL => [Math.atan2(v[1], v[0]) / rad, Math.asin(Math.max(-1, Math.min(1, v[2]))) / rad];
/** point at fraction t along the great circle a→b */
export function gc(a: LL, b: LL, t: number): LL {
  const A = vec(a), B = vec(b);
  const d = Math.acos(Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])); const s = Math.sin(d) || 1;
  const k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s;
  return toLL([A[0] * k1 + B[0] * k2, A[1] * k1 + B[1] * k2, A[2] * k1 + B[2] * k2]);
}
function inPoly([x, y]: LL, poly: LL[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
let DOTS: { ll: LL; v: number[] }[] | null = null;
function landDots() {
  if (DOTS) return DOTS;
  const out: { ll: LL; v: number[] }[] = [];
  for (let la = -56; la <= 82; la += 2.2) {
    const step = 2.2 / Math.max(0.25, Math.cos(la * rad));
    for (let lo = -180; lo < 180; lo += step) if (LAND.some((p) => inPoly([lo, la], p))) out.push({ ll: [lo, la], v: vec([lo, la]) });
  }
  DOTS = out; return out;
}
function sunVec() {
  const now = new Date();
  const doy = Math.floor((now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5);
  const decl = -23.44 * Math.cos((2 * Math.PI / 365) * (doy + 10));
  const lon = -((now.getUTCHours() + now.getUTCMinutes() / 60 - 12) * 15);
  return vec([lon, decl]);
}

export type GlobeProps = {
  width: number; height: number; flight: number; hue: number;
  target?: LL | null; // null = follow plane
  spin?: boolean; sel?: number; labels?: boolean; dim?: boolean; scale?: number;
};

export default function Globe(props: GlobeProps) {
  const cv = useRef<HTMLCanvasElement>(null);
  const live = useRef(props); live.current = props;
  const cur = useRef<{ lon: number; lat: number; spin: number } | null>(null);

  useEffect(() => {
    const c = cv.current!; const ctx = c.getContext('2d')!;
    const dots = landDots();
    let raf = 0, last = performance.now(), sun = sunVec(), sunAt = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const p = live.current; const k = 0.7; // canvas px per board px
      const W = Math.round(p.width * k), H = Math.round(p.height * k);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      if (now - sunAt > 60000) { sun = sunVec(); sunAt = now; }
      const plane = gc(LAX, LHR, p.flight);
      const tgt = p.target ?? plane;
      if (!cur.current) cur.current = { lon: tgt[0] - 160, lat: 20, spin: 0 }; // intro spin-in
      const s = cur.current;
      s.spin = p.spin ? s.spin + dt * 8 : s.spin * Math.exp(-dt * 2);
      let dl = tgt[0] + s.spin - s.lon; dl = ((dl + 540) % 360) - 180;
      const e = 1 - Math.exp(-dt * 2.6);
      s.lon += dl * e; s.lat += (Math.max(-10, Math.min(60, tgt[1] - 8)) - s.lat) * e;

      const R = Math.min(W, H) * 0.44 * (p.scale ?? 1), cx = W / 2, cy = H / 2;
      const l0 = s.lon * rad, p0 = s.lat * rad, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
      const proj = (lo: number, la: number) => {
        const l = lo * rad - l0, ph = la * rad, cph = Math.cos(ph), sph = Math.sin(ph), cl = Math.cos(l);
        return { x: cx + R * cph * Math.sin(l), y: cy - R * (cp0 * sph - sp0 * cph * cl), v: sp0 * sph + cp0 * cph * cl };
      };
      const H0 = p.hue;
      ctx.clearRect(0, 0, W, H);
      // atmosphere (2 stops)
      const atm = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.18);
      atm.addColorStop(0, `hsla(${H0}, 70%, 65%, ${p.dim ? 0.12 : 0.28})`); atm.addColorStop(1, `hsla(${H0}, 70%, 65%, 0)`);
      ctx.fillStyle = atm; ctx.beginPath(); ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2); ctx.fill();
      // ocean (2 stops)
      const oc = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      oc.addColorStop(0, `hsl(${H0}, 35%, 17%)`); oc.addColorStop(1, `hsl(${H0}, 40%, 5%)`);
      ctx.fillStyle = oc; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      // graticule
      ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1;
      const line = (pts: LL[]) => { ctx.beginPath(); let pen = false; for (const [lo, la] of pts) { const q = proj(lo, la); if (q.v > 0) { if (pen) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); pen = true; } else pen = false; } ctx.stroke(); };
      for (let lo = -180; lo < 180; lo += 30) line(Array.from({ length: 37 }, (_, i) => [lo, -90 + i * 5] as LL));
      for (let la = -60; la <= 60; la += 30) line(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, la] as LL));
      // land dots: day bright, night dim
      const ds = Math.max(1.4, R / 150);
      for (const d of dots) {
        const q = proj(d.ll[0], d.ll[1]); if (q.v <= 0.02) continue;
        const day = d.v[0] * sun[0] + d.v[1] * sun[1] + d.v[2] * sun[2];
        ctx.fillStyle = day > 0 ? `rgba(255,255,255,${(0.22 + 0.55 * q.v) * (p.dim ? 0.6 : 1)})` : `hsla(${H0}, 50%, 70%, ${0.1 + 0.2 * q.v})`;
        const z = ds * (0.55 + 0.45 * q.v); ctx.fillRect(q.x - z / 2, q.y - z / 2, z, z);
      }
      // day/night line (terminator)
      const u = Math.abs(sun[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const a1 = [sun[1] * u[2] - sun[2] * u[1], sun[2] * u[0] - sun[0] * u[2], sun[0] * u[1] - sun[1] * u[0]]; const n1 = Math.hypot(a1[0], a1[1], a1[2]); a1.forEach((_, i) => (a1[i] /= n1));
      const a2 = [sun[1] * a1[2] - sun[2] * a1[1], sun[2] * a1[0] - sun[0] * a1[2], sun[0] * a1[1] - sun[1] * a1[0]];
      ctx.strokeStyle = `hsla(${H0 + 40}, 80%, 72%, .35)`; ctx.lineWidth = Math.max(1.5, R / 160); ctx.setLineDash([R / 40, R / 60]);
      line(Array.from({ length: 121 }, (_, i) => { const t = (i / 120) * Math.PI * 2; return toLL([a1[0] * Math.cos(t) + a2[0] * Math.sin(t), a1[1] * Math.cos(t) + a2[1] * Math.sin(t), a1[2] * Math.cos(t) + a2[2] * Math.sin(t)]); }));
      ctx.setLineDash([]);
      // route: dashed future, solid flown
      const route = Array.from({ length: 81 }, (_, i) => gc(LAX, LHR, i / 80));
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1.5, R / 170); ctx.setLineDash([R / 70, R / 45]); line(route); ctx.setLineDash([]);
      ctx.strokeStyle = `hsl(${H0}, 75%, 70%)`; ctx.lineWidth = Math.max(2.5, R / 90); ctx.lineCap = 'round';
      line(route.slice(0, Math.max(2, Math.round(p.flight * 80) + 1)));
      // POIs
      const fs = Math.max(10, R / 16);
      ctx.font = `500 ${fs}px Inter, system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      POIS.forEach((poi, i) => {
        const q = proj(poi.ll[0], poi.ll[1]); if (q.v <= 0.05) return;
        const on = p.sel === i;
        if (on) { const pulse = 1 + 0.25 * Math.sin(now / 260); ctx.strokeStyle = `hsla(${H0}, 80%, 75%, .9)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, fs * 0.9 * pulse, 0, Math.PI * 2); ctx.stroke(); }
        ctx.fillStyle = on ? '#fff' : `hsla(${H0}, 60%, 85%, ${0.5 + 0.5 * q.v})`;
        ctx.beginPath(); ctx.arc(q.x, q.y, on ? fs * 0.35 : fs * 0.22, 0, Math.PI * 2); ctx.fill();
        if (p.labels !== false && (on || q.v > 0.5)) { ctx.fillStyle = on ? '#fff' : `rgba(255,255,255,${0.35 + 0.4 * q.v})`; ctx.font = `${on ? 600 : 400} ${on ? fs * 1.15 : fs * 0.8}px Inter, system-ui, sans-serif`; ctx.fillText(poi.name, q.x + fs * 0.7, q.y); }
      });
      // plane
      const q = proj(plane[0], plane[1]);
      if (q.v > 0) {
        const n = gc(LAX, LHR, Math.min(1, p.flight + 0.01)); const q2 = proj(n[0], n[1]);
        const ang = Math.atan2(q2.y - q.y, q2.x - q.x); const z = Math.max(8, R / 14);
        const glow = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, z * 2.4);
        glow.addColorStop(0, `hsla(${H0}, 80%, 70%, .55)`); glow.addColorStop(1, `hsla(${H0}, 80%, 70%, 0)`);
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(q.x, q.y, z * 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(ang); ctx.strokeStyle = '#fff'; ctx.lineWidth = z / 4.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-z, 0); ctx.lineTo(z, 0); ctx.moveTo(z * 0.15, 0); ctx.lineTo(-z * 0.4, -z * 0.85); ctx.moveTo(z * 0.15, 0); ctx.lineTo(-z * 0.4, z * 0.85);
        ctx.moveTo(-z * 0.85, 0); ctx.lineTo(-z * 1.1, -z * 0.4); ctx.moveTo(-z * 0.85, 0); ctx.lineTo(-z * 1.1, z * 0.4); ctx.stroke(); ctx.restore();
      }
      // limb highlight
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={cv} style={{ width: props.width, height: props.height, display: 'block' }} aria-label="Flight map globe (placeholder for Lufthansa Niceview)" />;
}
