'use client';
// Menu3D — the module menu as glossy 3D spheres. When the menu opens they morph in from the screen edges
// (stretched, like drops), then bounce and snap into round spheres on a gentle arc. Each sphere holds its own colour world.
// Swipe or turn the dial to roll the arc; tap a sphere to bring it forward; tap the front one to open it.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createWindowScene, type Tilt } from './holo3d';
import { iriMat, IRI_VERT, IRI_FN, tickMats } from './holoMat';

// Razor-thin crystal glass sphere shader — matches the sheer translucent Audio pop-up & travelling holographic rim
const clearGlassMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.FrontSide,
  uniforms: { uTime: { value: 0 }, uFocus: { value: 0 } },
  vertexShader: IRI_VERT,
  fragmentShader: `uniform float uTime; uniform float uFocus; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    ${IRI_FN}
    void main(){
      vec3 n = normalize(vN), v = normalize(vV);
      float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
      float rim = pow(1.0 - ndv, 4.2);                          // crisp hairline edge, not a thick glow
      float soft = pow(1.0 - ndv, 1.8) * 0.08;                  // whisper of curved glass depth
      float spec = pow(max(0.0, dot(reflect(-normalize(vec3(-0.4, 0.7, 0.6)), n), v)), 28.0) * 0.22;
      float ang = atan(n.y, n.x) / 6.2832 + 0.5 - uTime * 0.14; // travelling highlight around the rim
      float sweep = 0.25 + 0.75 * smoothstep(0.15, 0.85, fract(ang));
      vec3 edgeCol = mix(vec3(0.75, 0.85, 1.0), iri(ang * 1.1 + 0.2), 0.75);
      float bodyA = 0.035 + soft + uFocus * 0.025;
      float rimA = rim * (0.28 + uFocus * 0.72) * (0.45 + 0.55 * sweep);
      vec3 col = vec3(0.75, 0.84, 1.0) * (bodyA + spec) + edgeCol * rimA * 1.25;
      float a = clamp(bodyA + rimA + spec, 0.0, 0.92);
      gl_FragColor = vec4(col, a);
    }`,
});

const PATHS: Record<string, string[]> = {
  home: ['M12 4a8 8 0 1 0 0.01 0Z', 'M4 12h16', 'M12 4c3 3 3 13 0 16', 'M12 4c-3 3-3 13 0 16'],
  video: ['M10 8.5v7l6-3.5z'],
  audio: ['M12 4a8 8 0 1 0 0.01 0Z', 'M12 9.8a2.2 2.2 0 1 0 0.01 0Z'],
  lights: ['M12 8a4 4 0 1 0 0.01 0Z', 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4'],
  seat: ['M7 4l2 10h8M9 14l-1 6M17 14v6M6 20h13'],
  crew: ['M12 5.8a3.2 3.2 0 1 0 0.01 0Z', 'M5.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5'],
};
// each module's sphere has its own colour world (like small planets)
const WORLD: Record<string, [string, string, string]> = {
  home: ['#0a1d6b', '#1f6fd6', '#7fe3ff'], video: ['#3a0b2e', '#c2185b', '#ff9ac2'], audio: ['#22114f', '#6d3df0', '#c6b3ff'],
  lights: ['#4a2600', '#ff9f1c', '#ffe3a3'], seat: ['#0f2d3a', '#1aa6b7', '#b8f3ff'], crew: ['#1b1b2e', '#5c6bc0', '#e1e5ff'],
};
const sphereTex = (id: string) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!; const [a, b, d] = WORLD[id] ?? WORLD.home;
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, d); gr.addColorStop(0.45, b); gr.addColorStop(1, a); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 14; i++) { const x = (i * 97) % 512, y = 40 + ((i * 53) % 180), r = 20 + (i % 5) * 14; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'rgba(255,255,255,.22)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const iconTex = (id: string) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.scale(256 / 24, 256 / 24);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 1.3; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 0.8;
  (PATHS[id] ?? []).forEach(p => { const P = new Path2D(p); if (id === 'video') g.fill(P); else g.stroke(P); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export default function Menu3D({ ids, index, tilt, onIndex, onChoose, clear = false }: { ids: string[]; index: number; tilt: Tilt; onIndex: (i: number) => void; onChoose: (i: number) => void; clear?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ index, tilt, onIndex, onChoose }); ext.current = { index, tilt, onIndex, onChoose };
  useEffect(() => {
    const w = createWindowScene(host.current!, { exposure: 1.05 });
    w.scene.add(new THREE.AmbientLight('#ffffff', 0.35));
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(-1, 2, 3); w.scene.add(key);
    const rim = new THREE.DirectionalLight('#bfe9ff', 1.2); rim.position.set(1.5, -0.5, -1); w.scene.add(rim);
    const N = ids.length, C = new THREE.Vector3(0, 0.3, 0), STEP = 0.36;
    const spheres = ids.map((id, i) => {
      // same language as the home globe: a see-through iridescent glass shell with a skin of glowing dots
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 64, 48), clear ? clearGlassMat() : iriMat({ base: 0.02, rim: 0.42, scan: false })); m.userData.i = i;
      if (!clear) {
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#0b1a66', roughness: 0.45, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, transparent: true, opacity: 0.7 })); m.add(core);
      }
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex(id), transparent: true, depthWrite: false, depthTest: false })); icon.scale.setScalar(0.085); icon.renderOrder = 5; m.add(icon);
      // start at a screen edge, stretched like a drop
      const side = i % 2 ? 1 : -1;
      m.position.set(side * (0.9 + Math.random() * 0.3), 0.3 + (Math.random() - 0.5) * 1.2, 0.2);
      w.scene.add(m); return { m, icon, v: new THREE.Vector3(), sv: 0, sc: 0.2, delay: i * 0.06 + Math.random() * 0.05, side };
    });
    let rot = ext.current.index; const T0 = performance.now() / 1000;
    const target = new THREE.Vector3();
    w.onFrame(t => {
      const { index: I, tilt: Ti } = ext.current; w.setTilt(Ti); tickMats(w.scene, t);
      let tg = I; while (tg - rot > N / 2) tg -= N; while (tg - rot < -N / 2) tg += N; rot += (tg - rot) * 0.14;
      const since = performance.now() / 1000 - T0;
      spheres.forEach((s, i) => {
        let d = i - rot; while (d > N / 2) d -= N; while (d < -N / 2) d += N; const ad = Math.abs(d);
        const f = Math.max(0, 1 - ad);
        target.set(C.x + d * STEP, C.y - ad * ad * 0.03 + Math.sin(t * 1.3 + i) * 0.008, C.z - ad * 0.32);
        if (since > s.delay) {
          // springy position + scale: overshoots, bounces, settles
          s.v.addScaledVector(target.clone().sub(s.m.position), 0.11).multiplyScalar(0.78); s.m.position.add(s.v);
          const ts = (0.8 + f * 0.75) * (ad < 2.6 ? 1 : 0); s.sv = (s.sv + (ts - s.sc) * 0.16) * 0.74; s.sc += s.sv;
        }
        // morph: stretched along its motion while flying, snapping round as it lands
        const sp = Math.min(1, s.v.length() * 14), dir = Math.abs(s.v.x) > Math.abs(s.v.y);
        const sx = dir ? 1 + sp * 0.9 : 1 - sp * 0.35, sy = dir ? 1 - sp * 0.35 : 1 + sp * 0.9;
        s.m.scale.set(Math.max(0.01, s.sc * sx), Math.max(0.01, s.sc * sy), Math.max(0.01, s.sc));
        s.m.rotation.y = t * 0.25 + i; s.m.visible = s.sc > 0.02;
        const u = (s.m.material as THREE.ShaderMaterial).uniforms;
        if (clear) { u.uFocus.value = f; }
        else { u.uRim.value = 0.28 + f * 0.75; u.uBoost.value = f * 0.35; ((s.m.children.find(c => (c as THREE.Mesh).isMesh && c !== s.icon) as THREE.Mesh)?.material as THREE.MeshPhysicalMaterial | undefined)?.setValues({ opacity: 0.5 + f * 0.35 }); }
        (s.icon.material as THREE.SpriteMaterial).opacity = 0.4 + f * 0.6;
      });
    });
    w.setGestures({
      onSwipe: d => ext.current.onIndex((ext.current.index + d + N) % N),
      onTap: (x, y) => { const h = w.pick(x, y, spheres.map(s => s.m), false); if (!h) return; const i = h.object.userData.i as number; try { navigator.vibrate?.(8); } catch {} if (i === ext.current.index) ext.current.onChoose(i); else ext.current.onIndex(i); },
    });
    return () => w.dispose();
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
