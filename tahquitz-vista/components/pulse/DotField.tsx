'use client';
// DotField — the globe's language (glowing dots on springs, drifting, reacting to touch) applied to every room.
// Each mode is just a target shape the dots spring toward, plus one gesture that changes it:
//   music  — a record of dots; tap to play (rings pulse to a beat), drag sideways to scratch
//   movies — a screen of dots showing a drifting picture; tap and the dots burst and reform the next one
//   light  — an orb of dots; drag up/down to brighten, sideways to warm or cool
//   seat   — the seat drawn in dots; drag up/down to recline, it morphs from upright to flat bed
import { useEffect, useRef } from 'react';

export type DotMode = 'music' | 'movies' | 'light' | 'seat';
type P = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; s: number; ph: number; k: number };
const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch {} };
const N = 900;

export default function DotField({ mode, tilt, onValue }: { mode: DotMode; tilt: { x: number; y: number }; onValue?: (v: number) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ v: mode === 'light' ? 0.6 : mode === 'seat' ? 0.3 : 0, h: 0.5, play: false, spin: 0, scratch: 0, burst: 0, pic: 0, finger: null as null | { x: number; y: number }, tilt });
  st.current.tilt = tilt;

  useEffect(() => {
    const c = cv.current!; const g = c.getContext('2d')!;
    let W = 0, H = 0, dpr = 1, raf = 0, t0 = performance.now();
    const fit = () => { const r = c.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; c.width = W * dpr; c.height = H * dpr; };
    fit(); const ro = new ResizeObserver(fit); ro.observe(c);
    const ps: P[] = Array.from({ length: N }, (_, i) => ({ x: Math.random() * 400, y: Math.random() * 600, vx: 0, vy: 0, tx: 0, ty: 0, s: Math.random(), ph: Math.random() * 6.28, k: i / N }));

    // target shape for dot i at time t
    const target = (p: P, i: number, t: number) => {
      const S = st.current, cx = W / 2, cy = H * 0.46, R = Math.min(W, H) * 0.36;
      if (mode === 'music') {
        const ring = Math.floor(p.k * 14), a = (i * 2.399) + S.spin;
        const beat = S.play ? Math.pow(Math.max(0, Math.sin(t * 7.5)), 6) * (1 - ring / 14) * 14 : 0;
        const r = ring === 0 ? R * 0.16 * Math.sqrt(p.s) : R * (0.22 + ring / 14 * 0.78) + beat + Math.sin(a * 3 + t) * (S.play ? 2 : 0.6);
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.98];
      }
      if (mode === 'movies') {
        const cols = 40, rows = Math.ceil(N / cols), col = i % cols, row = Math.floor(i / cols);
        const w = W * 0.86, h = w * 0.56, x = cx - w / 2 + (col / (cols - 1)) * w, y = cy - h / 2 + (row / (rows - 1)) * h;
        const b = S.burst; const ang = p.ph, d = b * (60 + p.s * 220);
        return [x + Math.cos(ang) * d, y + Math.sin(ang) * d];
      }
      if (mode === 'light') {
        const rr = R * (0.35 + S.v * 0.65) * Math.sqrt(p.k < 0.75 ? p.s : 1.2 + p.s * 0.8);
        const a = i * 2.399 + t * (p.k < 0.75 ? 0.15 : 0.05);
        return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
      }
      // seat: back / cushion / legrest polyline that reclines with v (0 upright → 1 flat)
      const v = S.v, hip = { x: cx - W * 0.05, y: cy + R * 0.35 };
      const ba = (-80 + v * 72) * Math.PI / 180, la = (90 - v * 85) * Math.PI / 180;
      const L1 = R * 1.05, L2 = R * 0.75, L3 = R * 0.7, seg = p.k * 3, th = (p.s - 0.5) * 14;
      if (seg < 1.25) { const q = seg / 1.25; return [hip.x - Math.cos(ba) * L1 * q + th * Math.sin(ba), hip.y + Math.sin(ba) * L1 * q + th * Math.cos(ba)]; }
      if (seg < 2.1) { const q = (seg - 1.25) / 0.85; return [hip.x + L2 * q, hip.y + th]; }
      const q = (seg - 2.1) / 0.9, kx = hip.x + L2; return [kx + Math.cos(la) * L3 * q + th, hip.y + Math.sin(la) * L3 * q];
    };

    const color = (p: P, t: number) => {
      const S = st.current;
      if (mode === 'light') { const h = 30 + (1 - S.h) * 180; return `hsla(${h}, ${70 + S.v * 30}%, ${70 + S.v * 20}%, ${0.25 + S.v * 0.7})`; }
      if (mode === 'movies') { const n = Math.sin(p.x * 0.03 + t * 0.6 + S.pic) * Math.cos(p.y * 0.04 - t * 0.4 + S.pic * 2); const l = 45 + n * 35; return `hsla(${215 + n * 40 + S.pic * 30}, 80%, ${l}%, ${0.5 + n * 0.4})`; }
      if (mode === 'music') return S.play ? `hsla(${210 + p.k * 60 + Math.sin(t * 7.5) * 10}, 90%, 75%, .9)` : `hsla(215, 70%, 80%, .65)`;
      return `hsla(${210 + p.k * 30}, 80%, 78%, .85)`;
    };

    const loop = (now: number) => {
      const t = (now - t0) / 1000, S = st.current;
      S.spin += (S.play ? 0.018 : 0.002) + S.scratch; S.scratch *= 0.9; S.burst *= 0.93;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const ox = S.tilt.y * 0.4, oy = S.tilt.x * 0.4;
      for (let i = 0; i < N; i++) {
        const p = ps[i]; const [tx, ty] = target(p, i, t);
        const wob = Math.sin(t * 1.3 + p.ph) * 1.4;
        let ax = (tx + wob - p.x) * 0.06, ay = (ty + Math.cos(t * 1.1 + p.ph) * 1.4 - p.y) * 0.06;
        if (S.finger) { const dx = p.x - S.finger.x, dy = p.y - S.finger.y, d2 = dx * dx + dy * dy; if (d2 < 6400) { const f = (1 - d2 / 6400) * 2.2; ax += dx / Math.sqrt(d2 + 1) * f; ay += dy / Math.sqrt(d2 + 1) * f; } }
        p.vx = (p.vx + ax) * 0.82; p.vy = (p.vy + ay) * 0.82; p.x += p.vx; p.y += p.vy;
        const z = 0.6 + p.s * 0.8, r = (mode === 'light' ? 1.1 + S.v * 1.4 : 1.2) * z;
        g.fillStyle = color(p, t); g.beginPath(); g.arc(p.x + ox * z, p.y + oy * z, r, 0, 6.283); g.fill();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [mode]);

  const drag = useRef<{ x: number; y: number; v: number; h: number; moved: boolean } | null>(null);
  return (
    <canvas ref={cv} style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); const S = st.current; const r = e.currentTarget.getBoundingClientRect(); S.finger = { x: e.clientX - r.left, y: e.clientY - r.top }; drag.current = { x: e.clientX, y: e.clientY, v: S.v, h: S.h, moved: false }; }}
      onPointerMove={e => {
        const S = st.current, d = drag.current; const r = e.currentTarget.getBoundingClientRect();
        if (S.finger) S.finger = { x: e.clientX - r.left, y: e.clientY - r.top };
        if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 6) d.moved = true;
        if (mode === 'music') S.scratch = dx * 0.0006;
        if (mode === 'light' || mode === 'seat') { const nv = Math.max(0, Math.min(1, d.v - dy / (mode === 'seat' ? -260 : 260))); if (Math.round(nv * 20) !== Math.round(S.v * 20)) buzz(3); S.v = nv; onValue?.(nv); }
        if (mode === 'light') S.h = Math.max(0, Math.min(1, d.h + dx / 260));
      }}
      onPointerUp={() => { const S = st.current, d = drag.current; S.finger = null; drag.current = null; if (d && !d.moved) { if (mode === 'music') { S.play = !S.play; buzz(14); } if (mode === 'movies') { S.burst = 1; S.pic += 1; buzz(14); } } }}
      onPointerCancel={() => { st.current.finger = null; drag.current = null; }} />
  );
}
