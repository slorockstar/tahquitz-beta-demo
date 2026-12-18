'use client';
// Media3D — albums / films as real objects floating in the window space. The chosen one floats forward,
// out of the glass toward you; the rest fan back into the depth. Swipe to flick through, tap a cover to choose it,
// tap the front one to open it. Tilt and the whole row shifts behind the glass.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createWindowScene, contactShadow, type Tilt } from './holo3d';

export default function Media3D({ arts, index, video, tilt, onIndex, onOpen }: { arts: string[]; index: number; video: boolean; tilt: Tilt; onIndex: (i: number) => void; onOpen: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ index, tilt, onIndex, onOpen }); ext.current = { index, tilt, onIndex, onOpen };
  useEffect(() => {
    const w = createWindowScene(host.current!, { portal: true, exposure: 1.0 });
    const key = new THREE.DirectionalLight("#ffffff", 1.0); key.position.set(0.6, 1.5, 2); w.scene.add(key);
    w.scene.add(new THREE.AmbientLight('#ffffff', 0.6));
    const loader = new THREE.TextureLoader();
    const W = video ? 0.3 : 0.36, H = video ? 0.45 : 0.36, Y = 0.44;
    const spine = new THREE.MeshStandardMaterial({ color: '#15182a', roughness: 0.6 });
    const covers = arts.map((src, i) => {
      const tex = loader.load(src); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      if (video) { tex.repeat.set(0.84, 0.84); tex.offset.set(0.08, 0.08); } // crop out baked-in white poster borders for full-bleed fill
      const front = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }); // true colours, no lighting wash
      const side = new THREE.MeshStandardMaterial({ color: '#15182a', roughness: 0.6, transparent: true });
      const m = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.018), [side, side, side, side, front, side]); m.userData.i = i;
      const sh = contactShadow(W * 1.4, 0.25, 0.4); sh.position.y = -H / 2 - 0.06; m.add(sh); sh.rotation.x = -Math.PI / 2;
      w.scene.add(m); return { m, sh, front, side, op: 1, p: new THREE.Vector3(i * 0.5, Y, -1), r: 0 };
    });
    w.onFrame(t => {
      const { index: I, tilt: T } = ext.current; w.setTilt(T);
      covers.forEach((c, i) => {
        const d = i - I, ad = Math.abs(d);
        const tx = d === 0 ? 0 : Math.sign(d) * (0.3 + (ad - 1) * 0.12), tz = d === 0 ? 0.12 : -0.4 - ad * 0.2, ry = d === 0 ? Math.sin(t * 0.6) * 0.06 : -Math.sign(d) * 1.05;
        c.p.set(tx, Y + (d === 0 ? Math.sin(t * 1.2) * 0.012 : 0), tz);
        c.m.position.lerp(c.p, 0.14); c.r += (ry - c.r) * 0.14; c.m.rotation.y = c.r;
        // the chosen cover is fully solid; neighbours fade the further out they sit
        const to = d === 0 ? 1 : Math.max(0, 0.7 - (ad - 1) * 0.2); c.op += (to - c.op) * 0.15; c.front.opacity = c.op; c.side.opacity = c.op; c.front.depthWrite = c.op > 0.98; c.m.renderOrder = d === 0 ? 2 : 0;
        c.m.visible = ad <= 5 && c.op > 0.02; (c.sh.material as THREE.MeshBasicMaterial).opacity = d === 0 ? 0.5 : 0.25;
      });
    });
    w.setGestures({
      onSwipe: d => ext.current.onIndex(Math.max(0, Math.min(arts.length - 1, ext.current.index + d))),
      onTap: (x, y) => { const h = w.pick(x, y, covers.map(c => c.m), false); if (!h) return; const i = h.object.userData.i as number; if (i === ext.current.index) ext.current.onOpen(); else ext.current.onIndex(i); try { navigator.vibrate?.(8); } catch {} },
    });
    return () => w.dispose();
  }, [arts.join('|'), video]);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
