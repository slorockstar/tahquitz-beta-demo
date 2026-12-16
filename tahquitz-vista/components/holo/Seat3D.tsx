'use client';
// Seat3D — a realistically rendered first-class suite (three.js, physically based materials, soft shadows,
// studio reflections). Cream leather seat, glossy white shell, walnut table, brushed metal trim, a thin light line.
// Tap the headrest, seatback, seat or footrest to select it (it glows softly); the dial moves it.
// The phone's tilt orbits the camera in real time; dragging orbits too.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { iriMat, tickMats } from './holoMat';

export type SeatPart = 'headrest' | 'seatback' | 'seat' | 'footrest';
export const PARTS: SeatPart[] = ['headrest', 'seatback', 'seat', 'footrest'];
export type SeatPose = Record<SeatPart, number>; // each 0..1

const GLOW = new THREE.Color('#7fd8ff');

export default function Seat3D({ pose, selected, tilt, onSelect }: { pose: SeatPose; selected: SeatPart; tilt: { x: number; y: number }; onSelect: (p: SeatPart) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ pose, selected, tilt, onSelect }); ext.current = { pose, selected, tilt, onSelect };

  useEffect(() => {
    const el = host.current!;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(r.domElement); r.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 40);

    // ---------- materials ----------
    const leather = () => new THREE.MeshPhysicalMaterial({ color: '#e9e1d3', roughness: 0.62, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff4e0'), clearcoat: 0.08, emissive: GLOW.clone(), emissiveIntensity: 0 });
    const shellM = new THREE.MeshPhysicalMaterial({ color: '#f4f5f8', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
    const navyM = new THREE.MeshPhysicalMaterial({ color: '#0d1a4a', roughness: 0.45, clearcoat: 0.4 });
    const wood = new THREE.MeshStandardMaterial({ color: '#5a3b26', roughness: 0.38 });
    const metal = new THREE.MeshStandardMaterial({ color: '#c8cad1', metalness: 1, roughness: 0.28 });
    const lightLine = new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color('#9ad9ff'), emissiveIntensity: 2.2 });
    const screenM = new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.1, metalness: 0.2, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.9 });
    screenM.emissiveMap = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 144; const g = c.getContext('2d')!; const gr = g.createLinearGradient(0, 0, 256, 144); gr.addColorStop(0, '#05164D'); gr.addColorStop(0.5, '#3b49c9'); gr.addColorStop(1, '#00AFCB'); g.fillStyle = gr; g.fillRect(0, 0, 256, 144); g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 18px Helvetica'; g.fillText('LAX → HAM', 18, 120); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

    const pod = new THREE.Group(); scene.add(pod);
    const parts: Record<SeatPart, THREE.Mesh[]> = { headrest: [], seatback: [], seat: [], footrest: [] };
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, part?: SeatPart) => {
      const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); if (geo.type !== 'BoxGeometry') { const sheen = new THREE.Mesh(geo, iriMat({ base: 0, rim: 0.32, scan: false })); sheen.scale.setScalar(1.004); sheen.renderOrder = 2; m.add(sheen); } if (part) { parts[part].push(m); m.userData.part = part; } return m; };
    const rb = (w: number, h: number, d: number, rr = 0.05) => new RoundedBoxGeometry(w, h, d, 6, rr);

    // shell: a solid curved wall with a soft bevel (extruded arc), light line along its top edge
    const arc = new THREE.Shape(); const R1 = 1.15, R2 = 1.22, a0 = Math.PI * 0.08, a1 = Math.PI * 0.92;
    arc.absarc(0, 0, R2, a0, a1, false); arc.absarc(0, 0, R1, a1, a0, true);
    const shellG = new THREE.ExtrudeGeometry(arc, { depth: 1.2, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 64 });
    const shell = add(shellG, shellM, pod); shell.rotation.x = -Math.PI / 2; shell.position.set(0, 0, -0.05);
    const lineG = new THREE.TorusGeometry(1.185, 0.006, 8, 120, a1 - a0); const line = add(lineG, lightLine, pod); line.rotation.x = -Math.PI / 2; line.rotation.z = a0; line.position.set(0, 1.235, -0.05);
    // side console with walnut top, screen on the shell ahead
    add(rb(0.34, 0.58, 1.0, 0.04), shellM, pod).position.set(0.72, 0.29, 0.05);
    add(rb(0.38, 0.03, 1.04, 0.012), wood, pod).position.set(0.72, 0.6, 0.05);
    add(rb(0.07, 0.012, 0.3, 0.004), metal, pod).position.set(0.6, 0.62, 0.3);
    const scr = add(rb(0.62, 0.36, 0.03, 0.012), screenM, pod); scr.position.set(0, 0.95, 1.32); scr.rotation.y = Math.PI;
    add(rb(0.66, 0.4, 0.02, 0.012), navyM, pod).position.set(0, 0.95, 1.34);
    // ottoman
    add(rb(0.6, 0.36, 0.5, 0.08), leather(), pod).position.set(0, 0.18, 1.12);
    // seat base (navy) + cushion that slides
    add(rb(0.64, 0.24, 0.72, 0.05), navyM, pod).position.set(0, 0.12, 0.05);
    const seatG = new THREE.Group(); pod.add(seatG); seatG.position.set(0, 0.32, 0.05);
    const seatMat = leather(); add(rb(0.62, 0.15, 0.7, 0.07), seatMat, seatG, 'seat');
    for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.005, 0.003, 0.62), new THREE.MeshStandardMaterial({ color: '#cfc6b6', roughness: 0.9 }), seatG).position.set(i * 0.11, 0.076, 0);
    // backrest pivots at the rear
    const backP = new THREE.Group(); seatG.add(backP); backP.position.set(0, 0.05, -0.34);
    const backMat = leather(); add(rb(0.6, 0.85, 0.16, 0.08), backMat, backP, 'seatback').position.set(0, 0.42, 0);
    add(rb(0.5, 0.3, 0.06, 0.05), backMat, backP, 'seatback').position.set(0, 0.28, 0.09);
    // headrest with wings
    const headP = new THREE.Group(); backP.add(headP); headP.position.set(0, 0.86, 0);
    const headMat = leather(); add(rb(0.4, 0.22, 0.15, 0.08), headMat, headP, 'headrest').position.set(0, 0.11, 0.03);
    [-0.22, 0.22].forEach(x => add(rb(0.07, 0.2, 0.16, 0.03), headMat, headP, 'headrest').position.set(x, 0.11, 0.06));
    // footrest pivots at the front
    const footP = new THREE.Group(); seatG.add(footP); footP.position.set(0, -0.02, 0.35);
    const footMat = leather(); add(rb(0.58, 0.46, 0.1, 0.05), footMat, footP, 'footrest').position.set(0, -0.23, 0.02);
    // armrests with metal trim
    [-0.37, 0.37].forEach(x => { add(rb(0.1, 0.12, 0.62, 0.04), shellM, seatG).position.set(x, 0.15, -0.02); add(rb(0.105, 0.008, 0.6, 0.003), metal, seatG).position.set(x, 0.212, -0.02); });
    const partMats: Record<SeatPart, THREE.MeshPhysicalMaterial> = { headrest: headMat, seatback: backMat, seat: seatMat, footrest: footMat };

    const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshStandardMaterial({ color: '#1a1f3a', roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

    // lights: soft key with shadows, cool rim, warm fill
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(2, 4, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 }); scene.add(key);
    const rim = new THREE.SpotLight('#8fb8ff', 18, 8, 0.6, 0.6); rim.position.set(-2.5, 2.5, -2.5); scene.add(rim);
    const warm = new THREE.PointLight('#ffd39a', 1.4, 4); warm.position.set(0.6, 1.4, 0.9); scene.add(warm);

    const cur: SeatPose = { ...ext.current.pose };
    const orbit = { az: 0.85, el: 0.3 }; let raf = 0; const t0 = performance.now();
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el);
    const loop = () => {
      const { pose: P, selected: S, tilt: T } = ext.current; const time = (performance.now() - t0) / 1000;
      PARTS.forEach(k => { cur[k] += (P[k] - cur[k]) * 0.1; }); tickMats(pod, time);
      seatG.position.z = 0.05 + cur.seat * 0.22;
      backP.rotation.x = -(0.2 + cur.seatback * 1.2);
      headP.rotation.x = 0.35 - cur.headrest * 0.7;
      footP.rotation.x = -cur.footrest * 1.45;
      PARTS.forEach(k => { const m = partMats[k]; m.emissiveIntensity += ((k === S ? 0.22 + Math.sin(time * 3) * 0.08 : 0) - m.emissiveIntensity) * 0.15; });
      const az = orbit.az + T.y * 0.018 + Math.sin(time * 0.2) * 0.03, elv = Math.max(0.06, Math.min(1.1, orbit.el + T.x * 0.012)), R = 4.0;
      cam.position.set(Math.sin(az) * Math.cos(elv) * R, 0.5 + Math.sin(elv) * R, Math.cos(az) * Math.cos(elv) * R); cam.lookAt(0, 0.55, 0.15);
      r.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const ray = new THREE.Raycaster(); let down: { x: number; y: number; az: number; el: number } | null = null; const cv = r.domElement;
    const pick = (cx: number, cy: number) => { const b = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), cam);
      const p = ray.intersectObjects(PARTS.flatMap(k => parts[k]), false)[0]?.object.userData.part as SeatPart | undefined; if (p) { ext.current.onSelect(p); try { navigator.vibrate?.(10); } catch {} } };
    cv.addEventListener('pointerdown', e => { e.stopPropagation(); cv.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, az: orbit.az, el: orbit.el }; });
    cv.addEventListener('pointermove', e => { if (!down) return; orbit.az = down.az - (e.clientX - down.x) * 0.008; orbit.el = Math.max(0.06, Math.min(1.1, down.el + (e.clientY - down.y) * 0.005)); });
    cv.addEventListener('pointerup', e => { e.stopPropagation(); if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) pick(e.clientX, e.clientY); down = null; });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); pmrem.dispose(); r.dispose(); el.removeChild(cv); };
  }, []);

  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
