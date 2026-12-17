'use client';
// Lights3D — the same suite, lit by three real lights: Reading (spot from the shell), Ambient (strip along the shell),
// Table (small lamp on the console). Tap a lamp to choose it, drag up/down to dim, swipe for the next light.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createWindowScene, contactShadow, type Tilt } from './holo3d';
import { tickMats } from './holoMat';
import { buildSuite } from './suiteModel';

const WARM = new THREE.Color('#ffc46b'), OFF = new THREE.Color('#2a2c31');

export default function Lights3D({ levels, sel, tilt, onSelect, onAdjust, onSwipe }: { levels: number[]; sel: number; tilt: Tilt; onSelect?: (i: number) => void; onAdjust?: (d: number) => void; onSwipe?: (d: 1 | -1) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ levels, sel, tilt, onSelect, onAdjust, onSwipe }); ext.current = { levels, sel, tilt, onSelect, onAdjust, onSwipe };
  useEffect(() => {
    const w = createWindowScene(host.current!, { portal: true, shadows: true, exposure: 1.15 });
    w.scene.environmentIntensity = 0.25;
    const suite = buildSuite(); const g = suite.group; g.scale.setScalar(0.44); g.position.set(0.02, -0.12, -0.55); g.rotation.y = -0.72; w.scene.add(g); let zoom = 1, zoomT = 1, z0 = 1;
    const sh = contactShadow(1.5, 1.5, 0.6); sh.position.set(0.02, -0.119, -0.5); w.scene.add(sh);
    const fill = new THREE.HemisphereLight('#9fb6ff', '#0a0c20', 0.35); w.scene.add(fill);
    const toWorld = (v: THREE.Vector3) => g.localToWorld(v.clone());
    g.updateMatrixWorld(true);
    // reading: spotlight + lamp head on the shell
    const readPos = toWorld(suite.anchors.reading);
    const read = new THREE.SpotLight('#fff1d6', 0, 2.5, 0.5, 0.6, 1.5); read.position.copy(readPos); read.target.position.copy(toWorld(new THREE.Vector3(0, 0.45, 0.25))); read.castShadow = true; read.shadow.mapSize.set(1024, 1024); w.scene.add(read, read.target);
    const lampM = new THREE.MeshStandardMaterial({ color: '#c9cbd3', metalness: 0.8, roughness: 0.3, emissive: WARM.clone(), emissiveIntensity: 0 });
    const readHead = new THREE.Mesh(new THREE.SphereGeometry(0.022, 24, 16), lampM); readHead.position.copy(readPos); readHead.userData.light = 0; w.scene.add(readHead);
    // ambient: strip along the top of the shell (its light line) + a soft wash
    const stripM = new THREE.MeshStandardMaterial({ color: '#222', emissive: WARM.clone(), emissiveIntensity: 0 });
    const strip = new THREE.Mesh(new THREE.TorusGeometry(1.19, 0.012, 8, 100, Math.PI * 0.84), stripM); strip.rotation.x = -Math.PI / 2; strip.rotation.z = Math.PI * 0.08; strip.position.set(0, 1.245, -0.05); strip.userData.light = 1; g.add(strip);
    const amb = new THREE.PointLight('#ffd8a0', 0, 2.2, 1.2); amb.position.copy(toWorld(new THREE.Vector3(0, 1.1, -0.9))); w.scene.add(amb);
    // table lamp
    const tablePos = toWorld(suite.anchors.table).add(new THREE.Vector3(0, 0.05, 0));
    const globeM = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.15, emissive: WARM.clone(), emissiveIntensity: 0 });
    const tLamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 32, 20), globeM); tLamp.position.copy(tablePos); tLamp.userData.light = 2; w.scene.add(tLamp);
    const table = new THREE.PointLight('#ffb35c', 0, 1.2, 1.6); table.position.copy(tablePos).add(new THREE.Vector3(0, 0.04, 0)); w.scene.add(table);
    const hitM = new THREE.MeshBasicMaterial({ visible: false });
    const hits = [readPos, toWorld(new THREE.Vector3(0, 1.25, -1.15)), tablePos].map((p, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), hitM); m.position.copy(p); m.userData.light = i; w.scene.add(m); return m; });
    // a soft halo marks the chosen light
    const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,220,160,.9)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); w.scene.add(halo);
    const haloAt = [readPos, toWorld(new THREE.Vector3(0, 1.25, -1.15)), tablePos];
    // everything lives in one group so a pinch zooms the whole lit room together
    const world = new THREE.Group(); [...w.scene.children].filter(c => c.name !== "portal").forEach(c => world.add(c));
    // turn and zoom around the suite, like the Seat screen
    const PIV = new THREE.Vector3(0.02, 0.1, -0.55); const pivot = new THREE.Group(); pivot.position.copy(PIV); world.position.copy(PIV).multiplyScalar(-1); pivot.add(world); w.scene.add(pivot);
    let yaw = 0, yawT = 0, pitch = 0, pitchT = 0, grabLamp = false;
    const cur = [0, 0, 0];
    w.onFrame(t => {
      const { levels: L, sel: S, tilt: T } = ext.current; w.setTilt(T);
      for (let i = 0; i < 3; i++) cur[i] += (L[i] - cur[i]) * 0.1;
      read.intensity = cur[0] * 6; lampM.emissiveIntensity = cur[0] * 4; lampM.emissive.copy(OFF).lerp(WARM, cur[0]);
      amb.intensity = cur[1] * 3; stripM.emissiveIntensity = 0.3 + cur[1] * 4; stripM.emissive.copy(OFF).lerp(WARM, Math.min(1, cur[1] * 1.3));
      table.intensity = cur[2] * 1.5; globeM.emissiveIntensity = cur[2] * 4; globeM.emissive.copy(OFF).lerp(WARM, cur[2]);
      fill.intensity = 0.15 + (cur[0] + cur[1] + cur[2]) * 0.08; tickMats(g, t);
      zoom += (zoomT - zoom) * 0.12; yaw += (yawT - yaw) * 0.12; pitch += (pitchT - pitch) * 0.12;
      pivot.scale.setScalar(zoom); pivot.position.set(PIV.x, PIV.y, PIV.z + (zoom - 1) * 0.3); pivot.rotation.set(pitch, yaw + Math.sin(t * 0.25) * 0.03, 0);
      halo.position.lerp(haloAt[S], 0.15); halo.scale.setScalar(0.18 + cur[S] * 0.12 + Math.sin(t * 2.4) * 0.015); (halo.material as THREE.SpriteMaterial).opacity = 0.25 + cur[S] * 0.5;
    });
    w.setGestures({
      onTap: (x, y) => { const h = w.pick(x, y, hits, false); if (h) { ext.current.onSelect?.(h.object.userData.light); try { navigator.vibrate?.(8); } catch {} } },
      // touch a lamp and drag up/down to dim it; drag anywhere else to turn and tilt the suite
      onStart: (x, y) => { const h = w.pick(x, y, hits, false); grabLamp = !!h; if (h) ext.current.onSelect?.(h.object.userData.light); },
      onDragX: dx => { yawT += dx * 0.012; },
      onDragY: (dy, first) => { if (first) return; if (grabLamp) ext.current.onAdjust?.(-dy / 220); else pitchT = Math.max(-0.35, Math.min(0.6, pitchT + dy * 0.006)); },
      onPinch: (k, first) => { if (first) z0 = zoomT; else zoomT = Math.max(1, Math.min(2.6, z0 * k)); },
    });
    return () => w.dispose();
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
