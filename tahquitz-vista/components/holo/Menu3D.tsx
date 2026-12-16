'use client';
// Menu3D — the module menu as real glass spheres in the 3D window. Iridescent, transparent spheres orbit on a ring;
// the front one is the choice. Swipe or turn the dial to orbit, tap a sphere to bring it forward, tap the front one to open.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createWindowScene, type Tilt } from './holo3d';

const PATHS: Record<string, string[]> = {
  home: ['M12 4a8 8 0 1 0 0.01 0Z', 'M4 12h16', 'M12 4c3 3 3 13 0 16', 'M12 4c-3 3-3 13 0 16'],
  video: ['M12 4a8 8 0 1 0 0.01 0Z', 'M10.5 9v6l5-3z'],
  audio: ['M12 4a8 8 0 1 0 0.01 0Z', 'M12 9.8a2.2 2.2 0 1 0 0.01 0Z'],
  lights: ['M12 8a4 4 0 1 0 0.01 0Z', 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4'],
  seat: ['M7 4l2 10h8M9 14l-1 6M17 14v6M6 20h13'],
  crew: ['M12 5.8a3.2 3.2 0 1 0 0.01 0Z', 'M5.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5'],
};
const iconTex = (id: string) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.scale(256 / 24, 256 / 24);
  g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = 'rgba(160,220,255,.9)'; g.shadowBlur = 1.2;
  (PATHS[id] ?? []).forEach(p => g.stroke(new Path2D(p))); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export default function Menu3D({ ids, index, tilt, onIndex, onChoose }: { ids: string[]; index: number; tilt: Tilt; onIndex: (i: number) => void; onChoose: (i: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ index, tilt, onIndex, onChoose }); ext.current = { index, tilt, onIndex, onChoose };
  useEffect(() => {
    const w = createWindowScene(host.current!, { exposure: 1.1 });
    w.scene.add(new THREE.AmbientLight('#ffffff', 0.5));
    const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(1, 2, 3); w.scene.add(key);
    const rim = new THREE.PointLight('#a78bff', 3, 4); rim.position.set(-1, 0.6, 0.5); w.scene.add(rim);
    const N = ids.length, C = new THREE.Vector3(0, 0.3, 0), STEP = 0.36; // a gentle arc, one sphere per slot, no overlap
    const spheres = ids.map((id, i) => {
      const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.38, envMapIntensity: 1.6, iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [200, 700], clearcoat: 1, depthWrite: false });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 64, 48), glass); m.userData.i = i;
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex(id), transparent: true, depthWrite: false })); icon.scale.setScalar(0.09); m.add(icon);
      w.scene.add(m); return { m, icon, a: 0 };
    });
    let rot = ext.current.index;
    w.onFrame(t => {
      const { index: I, tilt: T } = ext.current; w.setTilt(T);
      let target = I; while (target - rot > N / 2) target -= N; while (target - rot < -N / 2) target += N;
      rot += (target - rot) * 0.12;
      spheres.forEach((s, i) => { let d = i - rot; while (d > N / 2) d -= N; while (d < -N / 2) d += N; const ad = Math.abs(d);
        s.m.visible = ad < 2.6; s.m.position.set(C.x + d * STEP, C.y - ad * ad * 0.03 + Math.sin(t * 1.3 + i) * 0.008, C.z - ad * 0.32);
        const f = Math.max(0, 1 - ad); s.m.scale.setScalar(0.8 + f * 0.75); s.m.rotation.y = t * 0.3 + i;
        (s.m.material as THREE.MeshPhysicalMaterial).opacity = 0.18 + f * 0.32; (s.icon.material as THREE.SpriteMaterial).opacity = 0.3 + f * 0.7; });
    });
    w.setGestures({
      onSwipe: d => ext.current.onIndex((ext.current.index + d + N) % N),
      onTap: (x, y) => { const h = w.pick(x, y, spheres.map(s => s.m), false); if (!h) return; const i = h.object.userData.i as number; try { navigator.vibrate?.(8); } catch {} if (i === ext.current.index) ext.current.onChoose(i); else ext.current.onIndex(i); },
    });
    return () => w.dispose();
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
