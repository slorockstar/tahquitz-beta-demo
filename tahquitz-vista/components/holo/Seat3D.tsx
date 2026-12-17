'use client';
// Seat3D — the suite floating in the window space. Touch a part and drag up/down to move it; swipe for the next part;
// tilt the phone and the suite shifts in depth behind the glass.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createWindowScene, contactShadow, type Tilt } from './holo3d';
import { tickMats } from './holoMat';
import { buildSuite, PARTS, type SeatPart, type SeatPose } from './suiteModel';
export { PARTS, type SeatPart, type SeatPose } from './suiteModel';

export default function Seat3D({ pose, selected, tilt, onSelect, onAdjust, onSwipe }: { pose: SeatPose; selected: SeatPart; tilt: Tilt; onSelect: (p: SeatPart) => void; onAdjust?: (d: number) => void; onSwipe?: (d: 1 | -1) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ pose, selected, tilt, onSelect, onAdjust, onSwipe }); ext.current = { pose, selected, tilt, onSelect, onAdjust, onSwipe };
  useEffect(() => {
    const w = createWindowScene(host.current!, { portal: true, shadows: true });
    const suite = buildSuite(); const g = suite.group; g.scale.setScalar(0.44); g.position.set(0.02, -0.12, -0.55); g.rotation.y = -0.72; w.scene.add(g); let zoom = 1, zoomT = 1, z0 = 1, yaw = 0, yawT = 0, pitch = 0, pitchT = 0, grab: SeatPart | null = null;
    const sh = contactShadow(1.5, 1.5, 0.55); sh.position.set(0.02, -0.119, -0.5); w.scene.add(sh);
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(1.5, 3, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.5, far: 8 }); w.scene.add(key);
    const rim = new THREE.SpotLight('#a9b8ff', 10, 6, 0.7, 0.6); rim.position.set(-2, 1.5, -2.5); rim.target = g; w.scene.add(rim);
    const cur: SeatPose = { ...ext.current.pose };
    w.onFrame(t => {
      const { pose: P, selected: S, tilt: T } = ext.current; w.setTilt(T);
      PARTS.forEach(k => { cur[k] += (P[k] - cur[k]) * 0.12; }); suite.setPose(cur);
      suite.setHighlight(S, 0.55 + Math.sin(t * 2.4) * 0.25); tickMats(g, t);
      yaw += (yawT - yaw) * 0.12; pitch += (pitchT - pitch) * 0.12; g.rotation.y = -0.72 + yaw + Math.sin(t * 0.25) * 0.03; g.rotation.x = pitch; zoom += (zoomT - zoom) * 0.12; g.scale.setScalar(0.44 * zoom); g.position.set(0.02, -0.12 - (zoom - 1) * 0.12, -0.55 + (zoom - 1) * 0.3); sh.visible = zoom < 1.2;
    });
    w.setGestures({
      onTap: (x, y) => { const h = w.pick(x, y, PARTS.flatMap(k => suite.parts[k]), false); const p = h?.object.userData.part as SeatPart | undefined; if (p) { ext.current.onSelect(p); try { navigator.vibrate?.(8); } catch {} } },
      // touch a part and drag up/down to move it; drag anywhere else to turn the suite and look from another angle
      onStart: (x, y) => { const h = w.pick(x, y, PARTS.flatMap(k => suite.parts[k]), false); grab = (h?.object.userData.part as SeatPart | undefined) ?? null; if (grab) ext.current.onSelect(grab); },
      onDragX: dx => { yawT += dx * 0.012; },
      onDragY: (dy, first) => { if (first) return; if (grab) ext.current.onAdjust?.(-dy / 220); else pitchT = Math.max(-0.35, Math.min(0.6, pitchT + dy * 0.006)); },
      onPinch: (k, first) => { if (first) z0 = zoomT; else zoomT = Math.max(1, Math.min(2.6, z0 * k)); },
    });
    return () => w.dispose();
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
