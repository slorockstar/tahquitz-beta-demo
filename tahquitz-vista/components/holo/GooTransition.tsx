'use client';
// GooTransition — organic page change. Soft holographic drops swirl in, touch and fuse (a true metaball field),
// then the joined shape swells over the screen and melts away. Rendered on a small canvas and scaled up, so it's smooth
// and cheap, and it keeps moving the whole time (no frozen blob).
import { useEffect, useRef } from 'react';

export default function GooTransition({ ox, oy, seed, dur = 1300, calm = false }: { ox: number; oy: number; seed: number; dur?: number; calm?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current!; const W = 72, H = 128; c.width = W; c.height = H; const g = c.getContext('2d')!;
    const img = g.createImageData(W, H); let raf = 0; const t0 = performance.now();
    let r = seed % 2147483647 || 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const n = calm ? 3 + Math.floor(rnd() * 2) : 6 + Math.floor(rnd() * 4);
    const blobs = Array.from({ length: n }, () => ({ a: rnd() * Math.PI * 2, R: (calm ? 0.22 : 0.3) + rnd() * (calm ? 0.22 : 0.35), r: (calm ? 0.09 : 0.07) + rnd() * 0.06, sw: (rnd() - 0.5) * (calm ? 0.8 : 2.4), ph: rnd() * 6 }));
    const X0 = ox / 100, Y0 = oy / 100, asp = H / W;
    const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const conv = ease(t / 0.6), grow = ease((t - 0.22) / 0.62), fade = 1 - ease((t - 0.74) / 0.26);
      // blob positions (normalized, y scaled for aspect)
      const P = blobs.map(b => { const R = b.R * (1 - conv * 0.95), a = b.a + b.sw * t; const wob = calm ? 0.06 * Math.sin(now / 420 + b.ph) : 0.25 * Math.sin(now / 160 + b.ph); return { x: X0 + Math.cos(a) * R * 0.9, y: Y0 + Math.sin(a) * R * 0.9 / asp * 1.1, r: b.r * (1 + wob) * (1 + conv * 0.4) }; });
      const mainR = 0.02 + grow * 1.6;
      const d = img.data;
      for (let j = 0; j < H; j++) { const yn = j / H; for (let i = 0; i < W; i++) { const xn = i / W;
        let f = 0; for (const p of P) { const dx = xn - p.x, dy = (yn - p.y) * asp; f += (p.r * p.r) / (dx * dx + dy * dy + 1e-5); }
        { const dx = xn - X0, dy = (yn - Y0) * asp; f += (mainR * mainR) / (dx * dx + dy * dy + 1e-5); }
        const k = (j * W + i) * 4;
        if (f < 0.85) { d[k + 3] = 0; continue; }
        const edge = Math.max(0, 1 - (f - 1) / 0.6); // bright rim where the field just crosses the surface
        const depth = Math.min(1, (f - 1) / 6);
        // deep navy core → Lufthansa blue → cool cyan rim, a breath of violet across the diagonal
        const v = 0.5 + 0.5 * Math.sin((xn + yn) * 3 + now / 400);
        // the Flight globe's palette: deep navy glass body, an iridescent rim that runs cyan → violet → soft pink around the shape
        const hue = (Math.atan2(yn - Y0, xn - X0) / 6.2832 + 0.5 + now / 2600) % 1;
        const ir = hue < .33 ? [0 + 167 * hue * 3, 175 - 36 * hue * 3, 203 + 52 * hue * 3] : hue < .66 ? [167 + 88 * (hue - .33) * 3, 139 + 4 * (hue - .33) * 3, 255 - 39 * (hue - .33) * 3] : [255 - 128 * (hue - .66) * 3, 143 + 84 * (hue - .66) * 3, 216 + 39 * (hue - .66) * 3];
        const rim = edge * (calm ? 0.34 : 0.9), body = calm ? 0.48 + 0.1 * (1 - depth) : 0.55 + 0.25 * (1 - depth);
        d[k] = 10 * body + ir[0] * rim * (calm ? 0.55 : 0.85) + 30 * v * (calm ? 0.06 : 0.15); d[k + 1] = 24 * body + ir[1] * rim * (calm ? 0.55 : 0.85) + 50 * (1 - depth) * (calm ? 0.12 : 0.3); d[k + 2] = 82 * body + ir[2] * rim * (calm ? 0.55 : 0.85) + 60 * (1 - depth) * (calm ? 0.18 : 0.4);
        d[k + 3] = Math.min(255, (f - 0.85) / 0.25 * 255) * fade * (calm ? 0.9 : 1); } }
      g.putImageData(img, 0, 0);
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={cv} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 20, pointerEvents: 'none', filter: calm ? 'blur(2.5px)' : 'blur(1.5px)' }} aria-hidden />;
}
