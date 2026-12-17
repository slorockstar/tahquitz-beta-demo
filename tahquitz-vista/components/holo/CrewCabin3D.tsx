'use client';
// CrewCabin3D — the First Class cabin (1A · 1D/G suite · 1K) as a real 3D model floating behind the glass.
// Glossy fuselage walls with windows, carpet, the galley up front. When you call, a crew member walks from the galley,
// down the aisle to your suite and turns to you. Tilt to look into the cabin; drag to turn it.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createWindowScene, contactShadow, type Tilt } from './holo3d';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildSuite } from './suiteModel';

export default function CrewCabin3D({ k, arrived, tilt, since, dur = 7 }: { k: number; arrived: boolean; tilt: Tilt; since?: number | null; dur?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ k, arrived, tilt, since, dur }); ext.current = { k, arrived, tilt, since, dur };
  useEffect(() => {
    const w = createWindowScene(host.current!, { portal: true, shadows: true, exposure: 1.05 });
    const cabin = new THREE.Group(); w.scene.add(cabin);
    const S = 0.29; cabin.scale.setScalar(S); cabin.position.set(0, -0.05, -0.85); cabin.rotation.set(0.55, -0.35, 0);
    const rb = (x: number, y: number, z: number, r = 0.04) => new RoundedBoxGeometry(x, y, z, 3, r);
    const std = (c: string, r = 0.5, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, ...extra });
    // floor: carpet with a centre runner
    const floor = new THREE.Mesh(rb(5.6, 0.06, 5.0, 0.03), std('#1c2350', 0.95)); floor.position.y = -0.03; floor.receiveShadow = true; cabin.add(floor);
    [-0.88, 0.88].forEach(x => { const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 4.6), std("#2b3570", 0.9)); runner.rotation.x = -Math.PI / 2; runner.position.set(x, 0.002, 0.1); cabin.add(runner); });
    // fuselage side walls (curved) with windows
    const wallM = std('#f2f3f7', 0.3, { clearcoat: 0.6, side: THREE.DoubleSide });
    [-1, 1].forEach(sd => {
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 5.0, 48, 1, true, sd < 0 ? Math.PI * 1.32 : Math.PI * 0.18, Math.PI * 0.5), wallM);
      wall.rotation.x = Math.PI / 2; wall.position.set(0, 0.9, 0); wall.receiveShadow = true; cabin.add(wall);
      for (let i = 0; i < 4; i++) { const win = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), new THREE.MeshStandardMaterial({ color: '#0a1340', emissive: new THREE.Color('#7fb8ff'), emissiveIntensity: 0.9 }));
        win.scale.y = 1.4; win.position.set(sd * 2.7, 1.0, -1.6 + i * 1.05); win.rotation.y = -sd * Math.PI / 2; cabin.add(win); }
    });
    // galley at the front: counters + trolley
    const galley = new THREE.Group(); galley.position.set(0, 0, -2.2); cabin.add(galley);
    const g1 = new THREE.Mesh(rb(3.4, 1.0, 0.5), std('#e9eaef', 0.35, { clearcoat: 0.5 })); g1.position.y = 0.5; g1.castShadow = true; galley.add(g1);
    const g2 = new THREE.Mesh(rb(3.4, 0.04, 0.55, 0.01), std('#5a3b26', 0.4)); g2.position.y = 1.02; galley.add(g2);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#ffd7a0'), emissiveIntensity: 2 })); glow.position.set(0, 1.2, 0.2); galley.add(glow);
    // three suites: 1A (you), 1D/G (double), 1K
    const mk = (x: number, sx = 1) => { const s = buildSuite({ screen: true, lite: true }); s.group.scale.set(0.55 * sx, 0.55, 0.55); s.group.position.set(x, 0, 0.6); s.group.rotation.y = Math.PI; cabin.add(s.group); return s; };
    const me = mk(-1.75); mk(0); mk(1.75);
    // your suite glows
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.82, 64), new THREE.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.8, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(-1.75, 0.01, 0.6); cabin.add(ring);
    // crew member: simple but grounded figure (navy uniform, skin, hair), walks with a real gait
    const crew = new THREE.Group(); cabin.add(crew);
    const uni = std('#0d1a4a', 0.55), skin = std('#e7c2a0', 0.6), hair = std('#3a2a20', 0.7), scarf = std('#ffad00', 0.5);
    const cap = (r: number, l: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 12), m); o.castShadow = true; return o; };
    const hip = new THREE.Group(); hip.position.y = 0.92; crew.add(hip);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.56, 20), uni); torso.position.y = 0.32; torso.castShadow = true; hip.add(torso);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.34, 20), uni); skirt.position.y = -0.1; skirt.castShadow = true; hip.add(skirt);
    const neck = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.025, 8, 20), scarf); neck.rotation.x = Math.PI / 2; neck.position.y = 0.62; hip.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), skin); head.position.y = 0.77; head.scale.set(0.92, 1.1, 0.95); head.castShadow = true; hip.add(head);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); bun.position.y = 0.79; bun.rotation.x = -0.3; hip.add(bun);
    const limb = (x: number, y: number, r: number, l1: number, l2: number, m1: THREE.Material, m2: THREE.Material) => { const top = new THREE.Group(); top.position.set(x, y, 0); hip.add(top); const a = cap(r, l1, m1); a.position.y = -l1 / 2 - r; top.add(a); const kn = new THREE.Group(); kn.position.y = -l1 - r * 1.6; top.add(kn); const b = cap(r * 0.85, l2, m2); b.position.y = -l2 / 2 - r; kn.add(b); return { top, kn }; };
    const legL = limb(-0.08, -0.2, 0.045, 0.32, 0.34, skin, skin), legR = limb(0.08, -0.2, 0.045, 0.32, 0.34, skin, skin);
    const armL = limb(-0.21, 0.56, 0.038, 0.24, 0.22, uni, skin), armR = limb(0.21, 0.56, 0.038, 0.24, 0.22, uni, skin);
    const cs = contactShadow(0.6, 0.6, 0.45); cs.position.y = 0.006; crew.add(cs);
    // Anna: a photoscanned person (RenderPeople "Claudia") with real motion capture from Mixamo — a walk, and a formal bow on arrival.
    // The simple figure stands in until she has loaded.
    let mixer: THREE.AnimationMixer | null = null, walkA: THREE.AnimationAction | null = null, bowA: THREE.AnimationAction | null = null;
    const gl = new GLTFLoader();
    // keep the natural up-down bob and hip sway of the capture, only remove forward travel (we move her along the aisle)
    const inPlace = (c: THREE.AnimationClip) => { c.tracks.forEach(tr => { if (/Hips.*\.position$/i.test(tr.name)) { const v = tr.values, z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] *= 0.35; v[i + 2] = z0; } } }); return c; };
    gl.load('/holo/anna/anna_walk.glb', g => {
      const obj = g.scene; obj.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; const mt = m.material as THREE.MeshStandardMaterial; mt.roughness = 0.7; mt.metalness = 0; } });
      const box = new THREE.Box3().setFromObject(obj); obj.scale.multiplyScalar(1.65 / ((box.max.y - box.min.y) || 1));
      crew.add(obj); hip.visible = false;
      mixer = new THREE.AnimationMixer(obj);
      if (g.animations[0]) { walkA = mixer.clipAction(inPlace(g.animations[0])); walkA.play(); }
      gl.load('/holo/anna/anna_bow.glb', b => { if (b.animations[0] && mixer) { bowA = mixer.clipAction(inPlace(b.animations[0])); bowA.setLoop(THREE.LoopOnce, 1); bowA.clampWhenFinished = true; } }, undefined, () => {});
    }, undefined, () => {});
    let bowed = false, lastT = 0;
    const FOCUS = new THREE.Vector3(0, 0.3, -0.2), FOCUS_POD = new THREE.Vector3(-1.3, 0.45, 0.45);
    // path: galley → aisle → stops beside 1A, facing it
    const PATH = [new THREE.Vector3(0.0, 0, -1.75), new THREE.Vector3(-0.88, 0, -1.3), new THREE.Vector3(-0.88, 0, 0.45), new THREE.Vector3(-0.98, 0, 0.6)];
    // a smooth curved route (no sharp corners) sampled by distance, so speed and turning are continuous
    const curve = new THREE.CatmullRomCurve3(PATH, false, 'centripetal', 0.5); curve.arcLengthDivisions = 400;
    const at = (k: number) => ({ p: curve.getPointAt(Math.min(1, Math.max(0, k))), dir: curve.getTangentAt(Math.min(0.999, Math.max(0.001, k))) });
    const ease = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x) * 0.35 + x * 0.65; // gentle start and stop
    let smoothYaw = 0, haveYaw = false, gait = 0;
    // lights
    w.scene.add(new THREE.HemisphereLight('#cfe0ff', '#151a3a', 0.6));
    const key = new THREE.DirectionalLight('#fff', 2); key.position.set(1, 3, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5 }); w.scene.add(key);
    void me;
    w.onFrame(t => {
      const E = ext.current; w.setTilt(E.tilt); const T = E.tilt;
      // progress from real time every frame (not the 10 Hz UI clock) — no stepping
      const raw = E.since != null ? (Date.now() - E.since) / 1000 / (E.dur ?? 7) : E.k; const K = ease(raw), A = raw >= 1;
      const { p, dir } = at(K); const dt0 = Math.max(1e-3, t - lastT); const speed = p.distanceTo(crew.position) / dt0; crew.position.copy(p);
      gait += ((A ? 0 : Math.min(1.0, speed / 1.15)) - gait) * 0.05; // feet match how fast she actually moves
      const yaw = A ? -Math.PI / 2 : Math.atan2(dir.x, dir.z); if (!haveYaw) { smoothYaw = yaw; haveYaw = true; }
      let dy = yaw - smoothYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; smoothYaw += dy * 0.06; crew.rotation.y = smoothYaw;
      const walking = !A && K > 0 && K < 1, ph = t * 9, sw = walking ? Math.sin(ph) * 0.5 : 0;
      legL.top.rotation.x = sw; legR.top.rotation.x = -sw; legL.kn.rotation.x = walking ? Math.max(0, -Math.sin(ph)) * 0.6 : 0; legR.kn.rotation.x = walking ? Math.max(0, Math.sin(ph)) * 0.6 : 0;
      armL.top.rotation.x = -sw * 0.7; armR.top.rotation.x = sw * 0.7; hip.position.y = 0.92 + (walking ? Math.abs(Math.cos(ph)) * 0.02 : 0);
      if (A) { armR.top.rotation.z = 0.25; armR.kn.rotation.x = -1.2; } // a small greeting gesture
      if (mixer) {
        const dt = Math.min(0.05, t - lastT); mixer.update(dt);
        if (walkA && !bowed) walkA.timeScale = gait;
        if (A && !bowed && bowA && walkA) { bowed = true; bowA.reset().play(); walkA.crossFadeTo(bowA, 0.5, false); }
        if (!A && bowed && walkA && bowA) { bowed = false; bowA.crossFadeTo(walkA.reset().play(), 0.4, false); }
      }
      lastT = t;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(t * (A ? 8 : 2.5)) * 0.3;
      // the camera drifts in toward your suite as Anna gets close, so the end frame matches the Seat view
      const zk = THREE.MathUtils.smoothstep(K, 0.0, 0.7), sc = 0.29 + zk * 0.36; // glide in onto your suite early, so the eye rests on the seat
      cabin.rotation.y = -0.35 - zk * 0.25 + Math.sin(t * 0.15) * 0.03; cabin.rotation.x = 0.55 - zk * 0.15;
      cabin.scale.setScalar(sc); const keep = cabin.position.clone(); cabin.position.set(0, 0, 0); cabin.updateMatrixWorld(true);
      const fp = cabin.localToWorld(FOCUS.clone().lerp(FOCUS_POD, zk)); const want = new THREE.Vector3(0, -0.02, -0.8 + zk * 0.15).sub(fp);
      cabin.position.copy(keep.lerp(want, 0.05));
    });
    return () => w.dispose();
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
