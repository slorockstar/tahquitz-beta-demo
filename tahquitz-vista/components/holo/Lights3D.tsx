'use client';
// Lights3D — the suite rendered with real light. Three actual light sources light the room:
//   Reading – a spotlight from the shell onto the seat, Ambient – a soft strip washing the curved wall,
//   Table – a small warm lamp on the side table. Levels drive real intensity + colour (warm yellow → off/charcoal).
// The camera drifts toward the light you've chosen and leans with the phone's tilt.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

const WARM = new THREE.Color('#ffc46b'), OFF = new THREE.Color('#2a2c31');

export default function Lights3D({ levels, sel, tilt }: { levels: number[]; sel: number; tilt: { x: number; y: number } }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ levels, sel, tilt }); ext.current = { levels, sel, tilt };

  useEffect(() => {
    const el = host.current!;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
    el.appendChild(r.domElement); r.domElement.style.cssText = 'width:100%;height:100%;display:block';
    RectAreaLightUniformsLib.init();
    const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#070a24', 6, 13);
    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    const std = (c: string, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
    const rb = (w: number, h: number, d: number, rr = 0.06) => new RoundedBoxGeometry(w, h, d, 5, rr);
    const mesh = <M extends THREE.Material>(g: THREE.BufferGeometry, m: M, x: number, y: number, z: number): THREE.Mesh<THREE.BufferGeometry, M> => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };

    // room: glossy floor, curved shell wall
    const floor = mesh(new THREE.CircleGeometry(6, 64), std('#0c1030', 0.35, 0.2), 0, 0, 0); floor.rotation.x = -Math.PI / 2;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 2.2, 64, 1, true, Math.PI * 0.55, Math.PI * 0.9), new THREE.MeshStandardMaterial({ color: '#d9dbe6', roughness: 0.75, side: THREE.BackSide }));
    wall.position.set(0, 1.1, 0.4); wall.receiveShadow = true; scene.add(wall);
    // seat + side table
    const fabric = std('#e8e2d8', 0.8);
    mesh(rb(0.7, 0.3, 0.75, 0.08), fabric, 0, 0.42, 0.1);
    const back = mesh(rb(0.68, 0.95, 0.18, 0.08), fabric, 0, 1.0, -0.32); back.rotation.x = -0.22;
    mesh(rb(0.42, 0.22, 0.16, 0.08), fabric, 0, 1.55, -0.45).rotation.x = -0.22;
    mesh(rb(0.66, 0.28, 0.7, 0.05), std('#2b2f3d', 0.5, 0.3), 0, 0.14, 0.1);
    const tableTop = mesh(rb(0.5, 0.05, 0.6, 0.02), std('#6e4b33', 0.4), 0.9, 0.72, 0.15);
    mesh(rb(0.42, 0.68, 0.5, 0.04), std('#ecedf2', 0.35), 0.9, 0.35, 0.15);

    // 1) reading: spotlight from the shell, visible lamp head
    const read = new THREE.SpotLight('#fff1d6', 0, 6, 0.42, 0.55, 1.6); read.position.set(-0.55, 2.05, -0.2); read.target.position.set(0, 0.6, 0.35);
    read.castShadow = true; read.shadow.mapSize.set(1024, 1024); scene.add(read, read.target);
    const readHead = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.12, 24), new THREE.MeshStandardMaterial({ color: '#c9cbd3', metalness: 0.8, roughness: 0.3, emissive: WARM.clone(), emissiveIntensity: 0 }), -0.55, 2.05, -0.2);
    readHead.lookAt(0, 0.6, 0.35); readHead.rotateX(Math.PI / 2);
    // 2) ambient: an area light along the top of the curved wall + glowing strip
    const amb = new THREE.RectAreaLight('#ffd8a0', 0, 2.6, 0.12); amb.position.set(0, 2.05, -1.6); amb.lookAt(0, 0.6, 0.6); scene.add(amb);
    const strip = mesh(new THREE.BoxGeometry(2.6, 0.025, 0.04), new THREE.MeshStandardMaterial({ color: '#222', emissive: WARM.clone(), emissiveIntensity: 0 }), 0, 2.05, -1.62);
    const fill = new THREE.HemisphereLight('#9fb6ff', '#0a0c20', 0.25); scene.add(fill);
    // 3) table lamp: small warm globe on the side table
    const table = new THREE.PointLight('#ffb35c', 0, 3, 1.8); table.position.set(0.95, 0.95, 0.05); table.castShadow = true; scene.add(table);
    const globe = mesh(new THREE.SphereGeometry(0.075, 32, 20), new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.15, transmission: 0.3, emissive: WARM.clone(), emissiveIntensity: 0 }), 0.95, 0.85, 0.05);
    mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.1, 16), std('#b8bac2', 0.3, 0.9), 0.95, 0.77, 0.05);
    void tableTop;
    // selection halo on the floor under the chosen light
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.33, 64), new THREE.MeshBasicMaterial({ color: '#9ee7ff', transparent: true, opacity: 0.6 })); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.005; scene.add(halo);
    const targets = [new THREE.Vector3(-0.2, 0.9, 0.2), new THREE.Vector3(0, 1.3, -1.2), new THREE.Vector3(0.9, 0.8, 0.1)];
    const haloAt = [new THREE.Vector3(0, 0, 0.35), new THREE.Vector3(0, 0, -1.0), new THREE.Vector3(0.95, 0, 0.15)];

    // iridescent motes drifting in the light
    const mp = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) mp.set([(Math.random() - 0.5) * 4, Math.random() * 2.4, (Math.random() - 0.5) * 3], i * 3);
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const motes = new THREE.Points(mg, new THREE.PointsMaterial({ size: 0.018, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true }));
    const mc = new Float32Array(260 * 3); const pal = ['#7fe3ff', '#a78bff', '#ff8fd8', '#ffe08a'].map(c => new THREE.Color(c)); for (let i = 0; i < 260; i++) { const c = pal[i % 4]; mc.set([c.r, c.g, c.b], i * 3); } mg.setAttribute('color', new THREE.BufferAttribute(mc, 3)); scene.add(motes);
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el);
    const cur = [0, 0, 0], look = targets[0].clone(); let raf = 0; const t0 = performance.now();
    const loop = () => {
      const { levels: L, sel: S, tilt: T } = ext.current; const t = (performance.now() - t0) / 1000;
      for (let i = 0; i < 3; i++) cur[i] += (L[i] - cur[i]) * 0.1;
      read.intensity = cur[0] * 38; readHead.material.emissiveIntensity = cur[0] * 3; readHead.material.emissive.copy(OFF).lerp(WARM, cur[0]);
      amb.intensity = cur[1] * 14; strip.material.emissiveIntensity = 0.2 + cur[1] * 4; strip.material.emissive.copy(OFF).lerp(WARM, Math.min(1, cur[1] * 1.4));
      table.intensity = cur[2] * 6; globe.material.emissiveIntensity = cur[2] * 4; globe.material.emissive.copy(OFF).lerp(WARM, cur[2]);
      fill.intensity = 0.12 + (cur[0] + cur[1] + cur[2]) * 0.05;
      halo.position.lerp(haloAt[S], 0.12); motes.rotation.y = t * 0.03; motes.position.y = Math.sin(t * 0.4) * 0.05; (halo.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 2.5) * 0.2;
      look.lerp(targets[S], 0.06);
      const az = 0.5 + (S - 1) * 0.35 + T.y * 0.015 + Math.sin(t * 0.25) * 0.03, el2 = 0.32 + T.x * 0.008;
      cam.position.set(look.x + Math.sin(az) * 3.6, 0.9 + Math.sin(el2) * 3.0, look.z + Math.cos(az) * 3.6); cam.lookAt(look);
      r.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); r.dispose(); el.removeChild(r.domElement); };
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
