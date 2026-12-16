'use client';
// Seat3D — a first-class pod rendered live in three.js with a holographic look:
// turquoise fresnel glow, glowing edges, floor grid, scanlines (CSS overlay).
// Tap a part (headrest, seatback, seat, footrest) to select it; the dial adjusts it.
// The phone's tilt orbits the camera in real time for depth; dragging orbits too.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { iriMat } from './holoMat';

export type SeatPart = 'headrest' | 'seatback' | 'seat' | 'footrest';
export const PARTS: SeatPart[] = ['headrest', 'seatback', 'seat', 'footrest'];
export type SeatPose = Record<SeatPart, number>; // each 0..1

const TURQ = new THREE.Color('#b9a8ff'), HOT = new THREE.Color('#ffffff');

const holoMat = (c: THREE.Color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uColor: { value: c.clone() }, uBoost: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); vY = wp.y; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform vec3 uColor; uniform float uBoost; uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vY;
    void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
      float scan = 0.85 + 0.15 * sin(vY * 140.0 - uTime * 3.0);
      float a = (0.07 + f * 0.85) * scan * (1.0 + uBoost * 0.9);
      gl_FragColor = vec4(mix(uColor, vec3(1.0), uBoost * 0.55) * a, a); }`,
});

export default function Seat3D({ pose, selected, tilt, onSelect }: { pose: SeatPose; selected: SeatPart; tilt: { x: number; y: number }; onSelect: (p: SeatPart) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ pose, selected, tilt, onSelect });
  ext.current = { pose, selected, tilt, onSelect };

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 50);

    // ---------- the pod ----------
    const pod = new THREE.Group(); scene.add(pod);
    const parts: Record<SeatPart, THREE.Mesh[]> = { headrest: [], seatback: [], seat: [], footrest: [] };
    const mats: THREE.ShaderMaterial[] = [];
    const add = (geo: THREE.BufferGeometry, parent: THREE.Object3D, part?: SeatPart, edgeA = 0.55) => {
      const m = iriMat({ base: 0.07, rim: 0.85 }); mats.push(m);
      const mesh = new THREE.Mesh(geo, m); parent.add(mesh);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), new THREE.LineBasicMaterial({ color: TURQ, transparent: true, opacity: edgeA, blending: THREE.AdditiveBlending, depthWrite: false }));
      mesh.add(edges);
      if (part) { parts[part].push(mesh); mesh.userData.part = part; (mesh.userData.edges = edges); }
      return mesh;
    };
    const rb = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 3, r);

    // privacy shell: a tall curved wall wrapping the seat
    const shell = new THREE.CylinderGeometry(1.25, 1.3, 1.25, 48, 1, true, Math.PI * 0.62, Math.PI * 1.25);
    const sh = add(shell, pod, undefined, 0.25); sh.position.set(0.05, 0.62, -0.1);
    // side console + table
    add(rb(0.32, 0.55, 1.1, 0.04), pod).position.set(0.68, 0.28, -0.05);
    add(rb(0.36, 0.03, 0.5, 0.012), pod).position.set(0.68, 0.57, 0.15);
    // ottoman in front
    add(rb(0.55, 0.32, 0.45, 0.06), pod).position.set(0, 0.16, 1.15);
    // seat base (fixed) + seat cushion that slides
    add(rb(0.62, 0.22, 0.7, 0.05), pod).position.set(0, 0.11, 0.05);
    const seatG = new THREE.Group(); pod.add(seatG); seatG.position.set(0, 0.3, 0.05);
    add(rb(0.62, 0.14, 0.68, 0.06), seatG, 'seat');
    // backrest pivots at the rear of the cushion
    const backP = new THREE.Group(); seatG.add(backP); backP.position.set(0, 0.04, -0.34);
    const back = add(rb(0.6, 0.82, 0.14, 0.06), backP, 'seatback'); back.position.set(0, 0.41, 0);
    // headrest pivots at the top of the back
    const headP = new THREE.Group(); backP.add(headP); headP.position.set(0, 0.84, 0);
    const head = add(rb(0.42, 0.24, 0.15, 0.07), headP, 'headrest'); head.position.set(0, 0.11, 0.03);
    // footrest pivots at the front of the cushion
    const footP = new THREE.Group(); seatG.add(footP); footP.position.set(0, -0.02, 0.34);
    const foot = add(rb(0.58, 0.46, 0.1, 0.05), footP, 'footrest'); foot.position.set(0, -0.23, 0.02);
    // armrests
    [-0.36, 0.36].forEach(x => add(rb(0.09, 0.12, 0.6, 0.03), seatG).position.set(x, 0.14, -0.02));

    // floor: grid + glowing ring
    const grid = new THREE.GridHelper(4, 24, TURQ, TURQ); (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.14; scene.add(grid);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.47, 96), new THREE.MeshBasicMaterial({ color: TURQ, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);
    // floating motes
    const mp = new Float32Array(240 * 3); for (let i = 0; i < 240; i++) { mp[i * 3] = (Math.random() - 0.5) * 3.4; mp[i * 3 + 1] = Math.random() * 2; mp[i * 3 + 2] = (Math.random() - 0.5) * 3.4; }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: '#9fe8f3', size: 0.012, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(motes);

    // ---------- live pose ----------
    const cur: SeatPose = { ...ext.current.pose };
    let orbit = { az: 0.75, el: 0.32 }, raf = 0;
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el);
    const t0 = performance.now();
    const loop = () => {
      const { pose: P, selected: S, tilt: T } = ext.current; const time = (performance.now() - t0) / 1000;
      PARTS.forEach(k => { cur[k] += (P[k] - cur[k]) * 0.12; });
      seatG.position.z = 0.05 + cur.seat * 0.22;                         // seat slides forward
      backP.rotation.x = -(0.22 + cur.seatback * 1.18);                  // upright → nearly flat
      headP.rotation.x = 0.35 - cur.headrest * 0.7;                     // tilt headrest
      footP.rotation.x = -cur.footrest * 1.45;                          // footrest swings up level
      // highlight the selected part
      mats.forEach(m => { m.uniforms.uTime.value = time; });
      PARTS.forEach(k => parts[k].forEach(mesh => { const on = k === S; const m = mesh.material as THREE.ShaderMaterial;
        m.uniforms.uBoost.value += ((on ? 1 + Math.sin(time * 3) * 0.25 : 0) - m.uniforms.uBoost.value) * 0.15;
        const e = mesh.userData.edges as THREE.LineSegments; (e.material as THREE.LineBasicMaterial).color.lerp(on ? HOT : TURQ, 0.15); }));
      motes.rotation.y = time * 0.02;
      // camera: tilt orbits in real time (gyro), plus a slow breathing drift
      const az = orbit.az + T.y * 0.018 + Math.sin(time * 0.2) * 0.04, elv = Math.max(0.05, Math.min(1.1, orbit.el + T.x * 0.012));
      const R = 4.1; cam.position.set(Math.sin(az) * Math.cos(elv) * R, 0.55 + Math.sin(elv) * R, Math.cos(az) * Math.cos(elv) * R); cam.lookAt(0, 0.55, 0.1);
      renderer.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // ---------- touch: tap a part to select, drag to orbit ----------
    const ray = new THREE.Raycaster(); let down: { x: number; y: number; az: number; el: number } | null = null;
    const pick = (cx: number, cy: number) => {
      const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), cam);
      const hits = ray.intersectObjects(PARTS.flatMap(k => parts[k]), false); const p = hits[0]?.object.userData.part as SeatPart | undefined;
      if (p) { ext.current.onSelect(p); try { navigator.vibrate?.(10); } catch {} }
    };
    const pd = (e: PointerEvent) => { e.stopPropagation(); renderer.domElement.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, az: orbit.az, el: orbit.el }; };
    const pm = (e: PointerEvent) => { if (!down) return; orbit.az = down.az - (e.clientX - down.x) * 0.008; orbit.el = Math.max(0.05, Math.min(1.1, down.el + (e.clientY - down.y) * 0.005)); };
    const pu = (e: PointerEvent) => { e.stopPropagation(); if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) pick(e.clientX, e.clientY); down = null; };
    renderer.domElement.addEventListener('pointerdown', pd); renderer.domElement.addEventListener('pointermove', pm); renderer.domElement.addEventListener('pointerup', pu);

    return () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); el.removeChild(renderer.domElement); scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); }); };
  }, []);

  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
