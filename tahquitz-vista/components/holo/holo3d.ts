// holo3d — the "window into the screen" engine shared by every Holo scene.
// The screen is a window: its plane is z = 0, half-height 1. The eye sits in front of it and slides with the phone's tilt,
// and an off-axis projection keeps the window edges fixed — so things behind the glass shift one way, things in front the other.
// That's the depth trick in the Spline "portal" example, without drawing the box.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const EYE_Z = 2.4;
export type Tilt = { x: number; y: number };

export function offAxis(cam: THREE.PerspectiveCamera, hw: number, hh: number, tilt: Tilt, gain = 1) {
  const ex = (tilt.y / 45) * 0.55 * gain, ey = (-tilt.x / 35) * 0.5 * gain, ez = EYE_Z, n = 0.05, f = 40;
  cam.position.set(ex, ey, ez); cam.quaternion.identity(); cam.updateMatrixWorld();
  cam.projectionMatrix.makePerspective(((-hw - ex) * n) / ez, ((hw - ex) * n) / ez, ((hh - ey) * n) / ez, ((-hh - ey) * n) / ez, n, f);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}

export type Gestures = { onTap?: (x: number, y: number) => void; onSwipe?: (dir: 1 | -1) => void; onDragY?: (dy: number, first: boolean) => void; onDragEnd?: () => void; onPinch?: (scale: number, first: boolean) => void; onStart?: (x: number, y: number) => void; onDragX?: (dx: number) => void };

export function createWindowScene(el: HTMLElement, opts: { shadows?: boolean; env?: boolean; exposure?: number } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opts.exposure ?? 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (opts.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  el.appendChild(renderer.domElement); renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
  const scene = new THREE.Scene();
  let pmrem: THREE.PMREMGenerator | null = null;
  if (opts.env !== false) { pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; }
  const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 40);
  let hw = 0.5625, hh = 1, raf = 0, tilt: Tilt = { x: 0, y: 0 }, update: ((t: number) => void) | null = null;
  const fit = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); hw = (w / h) * hh; };
  fit(); const ro = new ResizeObserver(fit); ro.observe(el);
  const t0 = performance.now();
  const loop = () => { const t = (performance.now() - t0) / 1000; update?.(t); offAxis(cam, hw, hh, tilt); renderer.render(scene, cam); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);

  // gestures: tap / horizontal swipe / vertical drag / pinch — one simple vocabulary for every scene
  const cv = renderer.domElement; let g: Gestures = {};
  const pts = new Map<number, { x: number; y: number }>(); let start: { x: number; y: number; t: number } | null = null, mode: 'none' | 'h' | 'v' | 'pinch' = 'none', lastY = 0, lastX = 0, pinch0 = 0;
  cv.addEventListener('pointerdown', e => { e.stopPropagation(); cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); mode = 'pinch'; g.onPinch?.(1, true); return; }
    start = { x: e.clientX, y: e.clientY, t: performance.now() }; mode = 'none'; lastY = e.clientY; lastX = e.clientX; g.onStart?.(e.clientX, e.clientY); });
  cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mode === 'pinch' && pts.size === 2) { const [a, b] = [...pts.values()]; g.onPinch?.(Math.hypot(a.x - b.x, a.y - b.y) / pinch0, false); return; }
    if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (mode === 'none' && Math.hypot(dx, dy) > 10) { mode = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; if (mode === 'v') g.onDragY?.(0, true); }
    if (mode === 'v') { g.onDragY?.(e.clientY - lastY, false); lastY = e.clientY; }
    if (mode === 'h') { g.onDragX?.(e.clientX - lastX); lastX = e.clientX; } });
  const up = (e: PointerEvent) => { e.stopPropagation(); pts.delete(e.pointerId); if (!start) { if (pts.size === 0) mode = 'none'; return; }
    const dx = e.clientX - start.x, dt = performance.now() - start.t;
    if (mode === 'none' && dt < 450) g.onTap?.(e.clientX, e.clientY);
    else if (mode === 'h' && Math.abs(dx) > 40) g.onSwipe?.(dx < 0 ? 1 : -1);
    else if (mode === 'v') g.onDragEnd?.();
    start = null; if (pts.size === 0) mode = 'none'; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  const ray = new THREE.Raycaster();
  const pick = (cx: number, cy: number, objs: THREE.Object3D[], recursive = true) => { const b = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), cam); return ray.intersectObjects(objs, recursive)[0]; };

  return {
    scene, renderer, cam, pick,
    setTilt: (t: Tilt) => { tilt = t; },
    setGestures: (x: Gestures) => { g = x; },
    onFrame: (fn: (t: number) => void) => { update = fn; },
    dispose: () => { cancelAnimationFrame(raf); ro.disconnect(); pmrem?.dispose(); renderer.dispose(); scene.traverse(o => { (o as THREE.Mesh).geometry?.dispose?.(); }); el.removeChild(cv); },
  };
}

// soft round contact shadow (a radial gradient on a plane) to anchor objects in space
let SHADOW_TEX: THREE.Texture | null = null;
export const contactShadow = (w: number, d: number, opacity = 0.45) => {
  if (!SHADOW_TEX) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); SHADOW_TEX = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m;
};
