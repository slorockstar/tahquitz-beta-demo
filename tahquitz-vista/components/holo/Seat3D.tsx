'use client';
// Seat3D — the suite floating in the window space. Touch a part and drag up/down to move it; swipe for the next part;
// tilt the phone and the suite shifts in depth behind the glass.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createWindowScene, contactShadow, type Tilt } from './holo3d';
import { buildSuite, PARTS, type SeatPart, type SeatPose } from './suiteModel';
export { PARTS, type SeatPart, type SeatPose } from './suiteModel';

export default function Seat3D({ pose, selected, tilt, onSelect, onAdjust, onSwipe }: { pose: SeatPose; selected: SeatPart; tilt: Tilt; onSelect: (p: SeatPart) => void; onAdjust?: (d: number) => void; onSwipe?: (d: 1 | -1) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ pose, selected, tilt, onSelect, onAdjust, onSwipe }); ext.current = { pose, selected, tilt, onSelect, onAdjust, onSwipe };
  useEffect(() => {
    const w = createWindowScene(host.current!, { shadows: true });
    const suite = buildSuite(); const g = suite.group; g.scale.setScalar(0.44); g.position.set(0.02, -0.12, -0.55); g.rotation.y = -0.72; w.scene.add(g);
    const sh = contactShadow(1.5, 1.5, 0.55); sh.position.set(0.02, -0.119, -0.5); w.scene.add(sh);
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(1.5, 3, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.5, far: 8 }); w.scene.add(key);
    const rim = new THREE.SpotLight('#a9b8ff', 10, 6, 0.7, 0.6); rim.position.set(-2, 1.5, -2.5); rim.target = g; w.scene.add(rim);
    const cur: SeatPose = { ...ext.current.pose };
    w.onFrame(t => {
      const { pose: P, selected: S, tilt: T } = ext.current; w.setTilt(T);
      PARTS.forEach(k => { cur[k] += (P[k] - cur[k]) * 0.12; }); suite.setPose(cur);
      PARTS.forEach(k => { const m = suite.partMats[k]; m.emissiveIntensity += ((k === S ? 0.2 + Math.sin(t * 3) * 0.07 : 0) - m.emissiveIntensity) * 0.15; });
      g.rotation.y = -0.72 + Math.sin(t * 0.25) * 0.04;
    });
    w.setGestures({
      onTap: (x, y) => { const h = w.pick(x, y, PARTS.flatMap(k => suite.parts[k]), false); const p = h?.object.userData.part as SeatPart | undefined; if (p) { ext.current.onSelect(p); try { navigator.vibrate?.(8); } catch {} } },
      onDragY: (dy, first) => { if (!first) ext.current.onAdjust?.(-dy / 220); },
      onSwipe: d => ext.current.onSwipe?.(d),
    });
    return () => w.dispose();
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
