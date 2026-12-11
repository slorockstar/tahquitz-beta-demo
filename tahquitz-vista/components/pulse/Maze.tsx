'use client';
// Maze — the wooden ball-in-a-maze, redrawn in dots. Tilt the phone to roll the ball to the centre.
// The puzzle tracks the flight: more hours left means more rings. The last hour is a single ring.
// Hitting a wall gives a small buzz; finishing gives a burst and a new maze. Shaking the phone deals a new maze.
// No gyroscope (desktop): press and hold, and the ball rolls toward your finger.
import { useEffect, useRef } from 'react';

const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch {} };
const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const TAU = Math.PI * 2;
const angDiff = (a: number, b: number) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export default function Maze({ tilt, hoursLeft, onWin }: { tilt: { x: number; y: number }; hoursLeft: number; onWin?: (n: number) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const ext = useRef({ tilt, hoursLeft, finger: null as null | { x: number; y: number }, onWin });
  ext.current.tilt = tilt; ext.current.hoursLeft = hoursLeft; ext.current.onWin = onWin;

  useEffect(() => {
    const c = cv.current!; const g = c.getContext('2d')!;
    let W = 0, H = 0, dpr = 1, raf = 0, seed = Math.floor(Date.now() / 36e5) + 7, wins = 0;
    const fit = () => { const r = c.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; c.width = W * dpr; c.height = H * dpr; };
    fit(); const ro = new ResizeObserver(fit); ro.observe(c);

    type Maze = { n: number; gaps: number[]; bars: number[][] };
    let M: Maze; const ball = { r: 0, a: 0, x: 0, y: 0, vx: 0, vy: 0 }; let burst = 0, flash = 0, lastHit = 0;
    const build = () => {
      const R = rnd(seed++); const n = Math.max(1, Math.min(6, Math.ceil(ext.current.hoursLeft)));
      const gaps = Array.from({ length: n }, () => R() * TAU);
      // radial bars in each corridor force you the long way round; corridor k lies between wall k and wall k+1
      const bars = Array.from({ length: n }, (_, k) => k === n - 1 ? [] : Array.from({ length: 1 + (k % 2) }, (_, j) => gaps[k] + Math.PI * (0.55 + j * 0.6) + (R() - 0.5) * 0.6));
      M = { n, gaps, bars }; ball.x = 0; ball.y = -1.08; ball.vx = ball.vy = 0; // start outside, top
    };
    build();
    const shake = () => { build(); burst = 1; buzz([20, 30, 20]); };
    window.addEventListener('pulse-shake', shake);

    const loop = () => {
      const { tilt: t, finger } = ext.current;
      const cx = W / 2, cy = H * 0.47, RR = Math.min(W, H) * 0.42; // RR = outer wall radius in px
      const wallR = (k: number) => 1 - k / (M.n + 0.6);              // wall k radius, as fraction of RR (k=0 outer)
      const br = 0.045, gapW = 0.15 / 1;                              // ball radius, gap half-width scale
      // gravity: phone tilt, or toward a held finger
      let gx = t.y / 25, gy = t.x / 25;
      if (finger) { const dx = (finger.x - cx) / RR - ball.x, dy = (finger.y - cy) / RR - ball.y, d = Math.hypot(dx, dy) || 1; gx = dx / d; gy = dy / d; }
      const gl = Math.hypot(gx, gy); if (gl > 1) { gx /= gl; gy /= gl; }
      ball.vx = (ball.vx + gx * 0.0016) * 0.985; ball.vy = (ball.vy + gy * 0.0016) * 0.985;
      ball.x += ball.vx; ball.y += ball.vy;
      // keep inside the outer rim (start lane outside the maze)
      let r = Math.hypot(ball.x, ball.y), a = Math.atan2(ball.y, ball.x);
      const hit = (sp: number) => { const now = performance.now(); if (sp > 0.006 && now - lastHit > 90) { buzz(Math.min(25, 4 + sp * 900)); lastHit = now; flash = 1; } };
      if (r > 1.14 - br) { const vr = ball.vx * Math.cos(a) + ball.vy * Math.sin(a); if (vr > 0) { hit(vr); ball.vx -= 1.5 * vr * Math.cos(a); ball.vy -= 1.5 * vr * Math.sin(a); } r = 1.14 - br; ball.x = Math.cos(a) * r; ball.y = Math.sin(a) * r; }
      // ring walls (with one gap each)
      for (let k = 0; k < M.n; k++) {
        const w = wallR(k), half = gapW / w;
        if (Math.abs(r - w) < br && Math.abs(angDiff(a, M.gaps[k])) > half) {
          const side = r > w ? 1 : -1, vr = ball.vx * Math.cos(a) + ball.vy * Math.sin(a);
          if (vr * side < 0) { hit(Math.abs(vr)); ball.vx -= 1.5 * vr * Math.cos(a); ball.vy -= 1.5 * vr * Math.sin(a); }
          r = w + side * br; ball.x = Math.cos(a) * r; ball.y = Math.sin(a) * r;
        }
      }
      // radial bars
      M.bars.forEach((bs, k) => bs.forEach(ba => {
        const r1 = wallR(k + 1), r0 = wallR(k); if (r < r1 || r > r0) return;
        const d = angDiff(a, ba) * r; if (Math.abs(d) < br) {
          const side = d > 0 ? 1 : -1, tx = -Math.sin(ba), ty = Math.cos(ba), vt = ball.vx * tx + ball.vy * ty;
          if (vt * side < 0) { hit(Math.abs(vt)); ball.vx -= 1.5 * vt * tx; ball.vy -= 1.5 * vt * ty; }
          const na = ba + side * br / r; ball.x = Math.cos(na) * r; ball.y = Math.sin(na) * r;
        }
      }));
      // goal
      if (Math.hypot(ball.x, ball.y) < wallR(M.n - 1) * 0.45) { wins++; burst = 1.4; buzz([30, 40, 30, 40, 80]); ext.current.onWin?.(wins); build(); }

      // draw — everything is dots
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      burst *= 0.94; flash *= 0.85;
      const px = -t.y * 0.5, py = -t.x * 0.5; // walls float a little above the floor: parallax depth
      // floor glow, sinks toward where gravity points
      const fl = g.createRadialGradient(cx + gx * RR * 0.3, cy + gy * RR * 0.3, 0, cx, cy, RR * 1.2);
      fl.addColorStop(0, 'rgba(0,175,203,.16)'); fl.addColorStop(1, 'rgba(0,175,203,0)'); g.fillStyle = fl; g.beginPath(); g.arc(cx, cy, RR * 1.2, 0, TAU); g.fill();
      const dot = (x: number, y: number, s: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); };
      const now = performance.now() / 1000;
      // outer rim
      for (let i = 0; i < 140; i++) { const aa = i / 140 * TAU, rr = 1.16 * RR + Math.sin(aa * 5 + now) * 1.5 + burst * 30 * Math.sin(i); dot(cx + Math.cos(aa) * rr + px * 1.3, cy + Math.sin(aa) * rr + py * 1.3, 1.4, 'rgba(234,240,255,.55)'); }
      for (let k = 0; k < M.n; k++) {
        const w = wallR(k), half = gapW / w, cnt = Math.floor(120 * w);
        for (let i = 0; i < cnt; i++) { const aa = i / cnt * TAU; if (Math.abs(angDiff(aa, M.gaps[k])) < half) continue;
          const jit = burst * 40 * Math.sin(i * 7.1 + k); const rr = w * RR + jit;
          dot(cx + Math.cos(aa) * rr + px, cy + Math.sin(aa) * rr + py, 1.7, `rgba(${200 + flash * 55},${225 + flash * 30},255,${0.75 + flash * 0.25})`); }
      }
      M.bars.forEach((bs, k) => bs.forEach(ba => { const r1 = wallR(k + 1), r0 = wallR(k); for (let q = 0; q <= 6; q++) { const rr = (r1 + (r0 - r1) * q / 6) * RR; dot(cx + Math.cos(ba) * rr + px, cy + Math.sin(ba) * rr + py, 1.7, 'rgba(220,235,255,.8)'); } }));
      // goal: a warm gold pulse
      const gr = wallR(M.n - 1) * 0.4 * RR; const gg = g.createRadialGradient(cx, cy, 0, cx, cy, gr * 1.6);
      gg.addColorStop(0, `rgba(255,173,0,${0.55 + Math.sin(now * 2) * 0.15})`); gg.addColorStop(1, 'rgba(255,173,0,0)'); g.fillStyle = gg; g.beginPath(); g.arc(cx, cy, gr * 1.6, 0, TAU); g.fill();
      // ball: a turquoise sphere with a shadow that falls away from "light"
      const bx = cx + ball.x * RR, by = cy + ball.y * RR, bR = br * RR;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(bx + 4 - px * 0.3, by + 6 - py * 0.3, bR, bR * 0.8, 0, 0, TAU); g.fill();
      const bg = g.createRadialGradient(bx - bR * 0.35, by - bR * 0.4, bR * 0.1, bx, by, bR);
      bg.addColorStop(0, '#e9fdff'); bg.addColorStop(0.35, '#4fd6ea'); bg.addColorStop(1, '#00788c'); g.fillStyle = bg; g.beginPath(); g.arc(bx, by, bR, 0, TAU); g.fill();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pulse-shake', shake); };
  }, []);

  const loc = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  return (
    <canvas ref={cv} style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
      onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); ext.current.finger = loc(e); }}
      onPointerMove={e => { if (ext.current.finger) ext.current.finger = loc(e); }}
      onPointerUp={e => { e.stopPropagation(); ext.current.finger = null; }} onPointerCancel={() => { ext.current.finger = null; }} />
  );
}
