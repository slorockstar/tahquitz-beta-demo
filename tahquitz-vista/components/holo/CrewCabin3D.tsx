'use client';
// CrewCabin3D — the First Class cabin (1A · 1D/G suite · 1K) as a real 3D model floating behind the glass.
// Glossy fuselage walls with windows, carpet, the galley up front. When you call, a crew member walks from the galley,
// down the aisle to your suite and turns to you. Tilt to look into the cabin; drag to turn it.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createWindowScene, contactShadow, type Tilt } from './holo3d';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { buildSuite } from './suiteModel';

export default function CrewCabin3D({ k, arrived, tilt }: { k: number; arrived: boolean; tilt: Tilt }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ k, arrived, tilt }); ext.current = { k, arrived, tilt };
  useEffect(() => {
    const w = createWindowScene(host.current!, { shadows: true, exposure: 1.05 });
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
    // Anna: a photoscanned person (RenderPeople), walked procedurally on her own skeleton. The simple figure stands in until she loads.
    type Rig = { bone: THREE.Bone; rest: THREE.Quaternion };
    let anna: { root: THREE.Object3D; b: Record<string, Rig>; side: Record<string, number> } | null = null;
    const tl = new THREE.TextureLoader();
    const dif = tl.load('/holo/anna/anna_dif.jpg'); dif.colorSpace = THREE.SRGBColorSpace; dif.flipY = true;
    const nrm = tl.load('/holo/anna/anna_norm.jpg');
    new FBXLoader().load("/holo/anna/anna.fbx", obj => { if (mixer) return;
      const mat = new THREE.MeshStandardMaterial({ map: dif, normalMap: nrm, roughness: 0.7 });
      obj.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isMesh) { m.material = mat; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
      const box = new THREE.Box3().setFromObject(obj); const h = box.max.y - box.min.y || 1; obj.scale.multiplyScalar(1.65 / h);
      const box2 = new THREE.Box3().setFromObject(obj); obj.position.y -= box2.min.y;
      crew.add(obj); hip.visible = false; obj.updateMatrixWorld(true);
      const b: Record<string, Rig> = {}; const side: Record<string, number> = {};
      const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
      obj.traverse(o => { if ((o as THREE.Bone).isBone) { const bone = o as THREE.Bone; b[bone.name] = { bone, rest: bone.quaternion.clone() }; side[bone.name] = Math.sign(bone.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).x) || 1; } });
      anna = { root: obj, b, side }; obj.userData.baseY = obj.position.y;
    }, undefined, () => {});
    // Preferred: real motion capture. If Mixamo exports are present (anna_walk.fbx = character + walk, anna_wave.fbx = wave clip),
    // she plays real animation through an AnimationMixer instead of the procedural walk.
    let mixer: THREE.AnimationMixer | null = null, walkA: THREE.AnimationAction | null = null, waveA: THREE.AnimationAction | null = null, mocapRoot: THREE.Object3D | null = null;
    new FBXLoader().load('/holo/anna/anna_walk.fbx', obj => {
      const mat = new THREE.MeshStandardMaterial({ map: dif, normalMap: nrm, roughness: 0.7 });
      obj.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isMesh) { m.material = mat; m.castShadow = true; m.frustumCulled = false; } });
      const box = new THREE.Box3().setFromObject(obj); obj.scale.multiplyScalar(1.65 / ((box.max.y - box.min.y) || 1));
      mixer = new THREE.AnimationMixer(obj);
      const clip = obj.animations[0]; if (clip) { clip.tracks = clip.tracks.filter(tr => !/Hips\.position/.test(tr.name)); walkA = mixer.clipAction(clip); walkA.play(); }
      if (anna) { crew.remove(anna.root); anna = null; }
      hip.visible = false; crew.add(obj); mocapRoot = obj;
      new FBXLoader().load('/holo/anna/anna_wave.fbx', w2 => { const c = w2.animations[0]; if (c && mixer) { waveA = mixer.clipAction(c); waveA.setLoop(THREE.LoopOnce, 1); waveA.clampWhenFinished = true; } }, undefined, () => {});
    }, undefined, () => {});
    let waved = false, lastT = 0;
    // rotate a bone about an axis given in Anna's own space (x = right/left, y = up, z = forward)
    const qa = new THREE.Quaternion(), qp = new THREE.Quaternion(), qr = new THREE.Quaternion(), ax = new THREE.Vector3();
    const turn = (name: string, axis: THREE.Vector3, ang: number) => { if (!anna) return; const r = anna.b[name]; if (!r) return;
      anna.root.getWorldQuaternion(qr); ax.copy(axis).applyQuaternion(qr);
      (r.bone.parent as THREE.Object3D).getWorldQuaternion(qp); ax.applyQuaternion(qp.clone().invert());
      qa.setFromAxisAngle(ax.normalize(), ang); r.bone.quaternion.copy(qa).multiply(r.rest); };
    const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
    // path: galley → aisle → stops beside 1A, facing it
    const PATH = [new THREE.Vector3(0.0, 0, -1.75), new THREE.Vector3(-0.88, 0, -1.3), new THREE.Vector3(-0.88, 0, 0.45), new THREE.Vector3(-0.98, 0, 0.6)];
    const lens = PATH.slice(1).map((p, i) => p.distanceTo(PATH[i])), tot = lens.reduce((a, b) => a + b, 0);
    const at = (k: number) => { let d = k * tot; for (let i = 0; i < lens.length; i++) { if (d <= lens[i]) return { p: PATH[i].clone().lerp(PATH[i + 1], d / lens[i]), dir: PATH[i + 1].clone().sub(PATH[i]).normalize() }; d -= lens[i]; } return { p: PATH[PATH.length - 1].clone(), dir: new THREE.Vector3(0, 0, 1) }; };
    // lights
    w.scene.add(new THREE.HemisphereLight('#cfe0ff', '#151a3a', 0.6));
    const key = new THREE.DirectionalLight('#fff', 2); key.position.set(1, 3, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5 }); w.scene.add(key);
    void me;
    w.onFrame(t => {
      const { k: K, arrived: A, tilt: T } = ext.current; w.setTilt(T);
      const { p, dir } = at(K); crew.position.copy(p);
      const yaw = A ? -Math.PI / 2 : Math.atan2(dir.x, dir.z); crew.rotation.y += (yaw - crew.rotation.y) * 0.12;
      const walking = !A && K > 0 && K < 1, ph = t * 6.5, sw = walking ? Math.sin(ph) * 0.5 : 0;
      legL.top.rotation.x = sw; legR.top.rotation.x = -sw; legL.kn.rotation.x = walking ? Math.max(0, -Math.sin(ph)) * 0.6 : 0; legR.kn.rotation.x = walking ? Math.max(0, Math.sin(ph)) * 0.6 : 0;
      armL.top.rotation.x = -sw * 0.7; armR.top.rotation.x = sw * 0.7; hip.position.y = 0.92 + (walking ? Math.abs(Math.cos(ph)) * 0.02 : 0);
      if (A) { armR.top.rotation.z = 0.25; armR.kn.rotation.x = -1.2; } // a small greeting gesture
      if (mixer) {
        const dt = Math.min(0.05, t - lastT); mixer.update(dt);
        if (walkA) walkA.timeScale = walking ? 1 : 0.0001;
        if (A && !waved && waveA && walkA) { waved = true; walkA.crossFadeTo(waveA.reset().play(), 0.4, false); }
        if (!A) waved = false;
        if (mocapRoot) { mocapRoot.position.x = 0; mocapRoot.position.z = 0; }
      }
      lastT = t;
      if (anna) {
        const S2 = anna.side; Object.values(anna.b).forEach(r => r.bone.quaternion.copy(r.rest));
        // arms down from the A-pose, then swing; legs swing with a knee bend; a little torso counter-rotation
        const armDown = 1.32;
        turn('upperarm_l', Z, -S2['upperarm_l'] * armDown); turn("upperarm_r", Z, -S2["upperarm_r"] * armDown); anna.root.updateMatrixWorld(true);
        if (walking) {
          turn("upperleg_l", X, -sw * 0.6); turn("upperleg_r", X, sw * 0.6); turn("spine_01", new THREE.Vector3(0, 1, 0), Math.sin(ph) * 0.08); anna.root.updateMatrixWorld(true);
          turn("lowerleg_l", X, Math.max(0, Math.sin(ph)) * 0.7); turn("lowerleg_r", X, Math.max(0, -Math.sin(ph)) * 0.7);
        }
        if (A) { turn('lowerarm_r', X, -1.1); turn('head', X, 0.12); }
        anna.root.position.y = anna.root.userData.baseY + (walking ? Math.abs(Math.cos(ph)) * 0.015 : 0);
      }
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(t * (A ? 8 : 2.5)) * 0.3;
      cabin.rotation.y = -0.35 + Math.sin(t * 0.15) * 0.03;
    });
    return () => w.dispose();
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
