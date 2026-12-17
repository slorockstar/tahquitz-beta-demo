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

export function createWindowScene(el: HTMLElement, opts: { shadows?: boolean; env?: boolean; exposure?: number; portal?: boolean } = {}) {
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
  // the portal: smooth light-shaded walls running from the window edge back into the screen, and a thin glowing rim.
  // No dots — depth comes from the shading and from the corners sliding as you tilt.
  const portal = opts.portal ? makeSpace() : null; if (portal) scene.add(portal.group);
  const fit = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); hw = (w / h) * hh; portal?.fit(hw, hh); };
  fit(); const ro = new ResizeObserver(fit); ro.observe(el);
  const t0 = performance.now();
  const loop = () => { const t = (performance.now() - t0) / 1000; update?.(t); if (portal) portal.mat.uniforms.uTime.value = t; offAxis(cam, hw, hh, tilt, 1.45); renderer.render(scene, cam); raf = requestAnimationFrame(loop); };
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

const DEPTH = 1.7, INSET = 0.035;
function makePortal() {
  const group = new THREE.Group(); group.name = "portal"; group.name = "portal";
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vP; varying vec2 vUv; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uTime; varying vec3 vP; varying vec2 vUv;
      vec3 iri(float h){ h = fract(h); vec3 a = vec3(0.0,0.62,0.80), b = vec3(0.42,0.32,1.0), c = vec3(0.95,0.45,0.85);
        return h < .33 ? mix(a,b,h*3.) : h < .66 ? mix(b,c,(h-.33)*3.) : mix(c,a,(h-.66)*3.); }
      void main(){
        float d = clamp(-vP.z / ${DEPTH.toFixed(2)}, 0., 1.);                 // 0 at the window, 1 at the back
        float hue = atan(vP.y, vP.x) / 6.2832 + 0.55 + uTime * 0.01;
        vec3 wall = iri(hue);
        // dark walls for depth; the holographic colour is only a ~10% whisper, a little stronger right at the opening
        vec3 base = mix(vec3(0.035, 0.05, 0.16), vec3(0.012, 0.018, 0.07), smoothstep(0.0, 1.0, d));
        vec3 col = base + wall * (0.14 * (1. - d * 0.6)) + (1. - d) * 0.02;
        float edgeLine = smoothstep(0.985, 1.0, max(abs(vUv.x - .5), abs(vUv.y - .5)) * 2.);   // faint seams where walls meet
        col += edgeLine * 0.12;
        gl_FragColor = vec4(col, 0.28 + d * 0.32); }` });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: {},
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float r = distance(vUv, vec2(.5, .45)); vec3 c = mix(vec3(.03,.04,.13), vec3(.01,.015,.06), smoothstep(0., .7, r)); gl_FragColor = vec4(c, .55); }`, transparent: true, depthWrite: false }));
  back.position.z = -DEPTH; back.renderOrder = -2; group.add(back);
  const walls = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.renderOrder = -1; group.add(m); return m; });
  // thin iridescent rim at the window
  const rimMat = new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.22 });
  let rim: THREE.Mesh | null = null;
  const fit = (hw: number, hh: number) => {
    const w = hw * (1 - INSET), h = hh * (1 - INSET * hw / hh);
    back.scale.set(w * 2, h * 2, 1);
    const [L, R, T, B] = walls;
    L.scale.set(DEPTH, h * 2, 1); L.position.set(-w, 0, -DEPTH / 2); L.rotation.set(0, Math.PI / 2, 0);
    R.scale.set(DEPTH, h * 2, 1); R.position.set(w, 0, -DEPTH / 2); R.rotation.set(0, -Math.PI / 2, 0);
    T.scale.set(w * 2, DEPTH, 1); T.position.set(0, h, -DEPTH / 2); T.rotation.set(Math.PI / 2, 0, 0);
    B.scale.set(w * 2, DEPTH, 1); B.position.set(0, -h, -DEPTH / 2); B.rotation.set(-Math.PI / 2, 0, 0);
    if (rim) { group.remove(rim); rim.geometry.dispose(); }
    const sh = new THREE.Shape(), r = 0.08, t = 0.006; const rr = (S: THREE.Shape | THREE.Path, x0: number, y0: number, x1: number, y1: number, q: number) => { S.moveTo(x0 + q, y0); S.lineTo(x1 - q, y0); S.absarc(x1 - q, y0 + q, q, -Math.PI / 2, 0, false); S.lineTo(x1, y1 - q); S.absarc(x1 - q, y1 - q, q, 0, Math.PI / 2, false); S.lineTo(x0 + q, y1); S.absarc(x0 + q, y1 - q, q, Math.PI / 2, Math.PI, false); S.lineTo(x0, y0 + q); S.absarc(x0 + q, y0 + q, q, Math.PI, Math.PI * 1.5, false); };
    rr(sh, -w - t, -h - t, w + t, h + t, r + t); const hole = new THREE.Path(); rr(hole, -w, -h, w, h, r); sh.holes.push(hole);
    rim = new THREE.Mesh(new THREE.ShapeGeometry(sh, 16), rimMat); rim.position.z = 0.001; group.add(rim);
  };
  return { group, mat, fit };
}

// "space" — the Flight screen's feel for every scene: open depth, faint stars at many distances and a soft glow behind
// the subject. Tilt makes near and far stars slide apart, which is where the depth comes from. No walls.
function makeSpace() {
  const group = new THREE.Group(); group.name = 'portal';
  const N = 700, pos = new Float32Array(N * 3), size = new Float32Array(N);
  for (let i = 0; i < N; i++) { const z = -0.4 - Math.pow(Math.random(), 1.6) * 7; const spread = 1 + (-z) / 2.4;
    pos.set([(Math.random() - 0.5) * 2.4 * spread, (Math.random() - 0.5) * 2.6 * spread, z], i * 3); size[i] = 0.5 + Math.random() * 1.5; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: `attribute float size; uniform float uPx; uniform float uTime; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uPx * 3.0 / -mv.z; vA = (0.35 + 0.25 * sin(uTime * 1.3 + position.x * 40.0)) * clamp(3.0 / -mv.z, 0.25, 1.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; float a = smoothstep(.5, 0., d) * vA; gl_FragColor = vec4(vec3(.85,.92,1.) * a, a); }` });
  group.add(new THREE.Points(g, mat));
  // soft halo behind the subject, like the globe's glow
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(120,170,255,.22)'); gr.addColorStop(.5, 'rgba(100,120,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.set(0, 0.2, -1.6); group.add(halo);
  return { group, mat, fit: (_hw: number, hh: number) => { mat.uniforms.uPx.value = (typeof window !== 'undefined' ? Math.min(2, devicePixelRatio || 1) : 1) * 2 * hh; } };
}
