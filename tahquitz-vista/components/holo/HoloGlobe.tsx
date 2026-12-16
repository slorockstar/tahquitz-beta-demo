'use client';
// HoloGlobe — the home screen globe as a true 3D hologram (three.js).
// Continents are iridescent dots on a glass sphere, the LAX → HAM route arcs above the surface with light flowing
// along it, the plane is a bright bead, and thin orbit rings circle the planet. Tilt the phone to look around it,
// drag to spin it (springs back to the plane), the dial (zoom prop) flies the camera in.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import { geoContains, geoInterpolate } from 'd3-geo';
import land110 from 'world-atlas/land-110m.json';
import { iriMat, IRI_FN, tickMats } from './holoMat';
import { offAxis } from './holo3d';

type LL = [number, number];
const D = Math.PI / 180;
const LAND = feature(land110 as any, (land110 as any).objects.land) as any;
const v3 = ([lon, lat]: LL, r = 1) => new THREE.Vector3(Math.cos(lat * D) * Math.sin(lon * D) * r, Math.sin(lat * D) * r, Math.cos(lat * D) * Math.cos(lon * D) * r);

let LAND_PTS: Float32Array | null = null; // cached between visits
const landPoints = () => {
  if (LAND_PTS) return LAND_PTS;
  const N = 9000, out: number[] = [], ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i; const x = Math.cos(th) * r, z = Math.sin(th) * r;
    const lon = Math.atan2(x, z) / D, lat = Math.asin(y) / D; if (geoContains(LAND, [lon, lat])) out.push(x, y, z); }
  return (LAND_PTS = new Float32Array(out));
};

export default function HoloGlobe({ from, to, progress, zoom, tilt, onZoom }: { from: LL; to: LL; progress: number; zoom: number; tilt: { x: number; y: number }; onZoom?: (z: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const ext = useRef({ zoom, tilt, progress, onZoom }); ext.current = { zoom, tilt, progress, onZoom };

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    el.appendChild(renderer.domElement); renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(36, 1, 0.01, 50);
    const holder = new THREE.Group(); scene.add(holder); holder.scale.setScalar(0.5);
    const world = new THREE.Group(); holder.add(world);

    // glass shell + soft inner core
    world.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), iriMat({ base: 0.03, rim: 0.75 })));
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.08, 64, 48), iriMat({ base: 0.0, rim: 0.35, scan: false })); holder.add(atmo);

    // continents as dots (iridescent by latitude + view)
    const lp = landPoints(); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    const dotMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `uniform float uPx; varying float vF; varying float vY; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vec3 n = normalize(wp.xyz); vF = dot(n, normalize(cameraPosition - wp.xyz)); vY = position.y; vec4 mv = viewMatrix * wp; gl_PointSize = uPx * 9.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime; varying float vF; varying float vY; ${IRI_FN}
        void main(){ if (vF < -0.05) discard; vec2 c = gl_PointCoord - .5; float d = length(c); if (d > .5) discard;
          float a = smoothstep(.5, .1, d) * (0.35 + 0.65 * clamp(vF, 0., 1.)); vec3 col = mix(iri(vY * .6 + uTime * .03 + vF * .4), vec3(1.), .35); gl_FragColor = vec4(col * a, a); }` });
    world.add(new THREE.Points(lg, dotMat));

    // graticule lines, faint
    const grat = new THREE.Group(); world.add(grat);
    const gm = new THREE.LineBasicMaterial({ color: '#8fd8ff', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let lat = -60; lat <= 60; lat += 30) { const pts = []; for (let lon = -180; lon <= 180; lon += 4) pts.push(v3([lon, lat], 1.001)); grat.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gm)); }
    for (let lon = -180; lon < 180; lon += 30) { const pts = []; for (let lat = -90; lat <= 90; lat += 4) pts.push(v3([lon, lat], 1.001)); grat.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gm)); }

    // route arc lifted above the surface, light flows along it
    const gi = geoInterpolate(from, to); const arcAt = (u: number) => v3(gi(u) as LL, 1 + Math.sin(u * Math.PI) * 0.16);
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 64 }, (_, i) => arcAt(i / 63)));
    const arcMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uP: { value: progress } },
      vertexShader: `varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uTime; uniform float uP; varying float vU; ${IRI_FN}
        void main(){ float past = step(vU, uP); float flow = pow(.5 + .5 * sin((vU - uTime * .12) * 60.), 6.);
          float a = past * .9 + (1. - past) * (.18 + flow * .55); gl_FragColor = vec4(mix(iri(vU + uTime * .05), vec3(1.), past * .4) * a, a); }` });
    world.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.006, 8, false), arcMat));
    // endpoints: rings on the ground
    [from, to].forEach(ll => { const p = v3(ll, 1.002); const r = new THREE.Mesh(new THREE.RingGeometry(0.025, 0.032, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); r.position.copy(p); r.lookAt(p.clone().multiplyScalar(2)); world.add(r); });
    // plane bead + halo + pulse ring
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' })); world.add(bead);
    const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(160,220,255,.6)'); gr.addColorStop(0.6, 'rgba(200,140,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(0.22); world.add(halo);

    // orbit rings
    const rings = new THREE.Group(); rings.visible = false; // orbit rings removed
    [[1.32, 0.35, 0.2], [1.5, -0.5, 0.9], [1.7, 0.15, -0.6]].forEach(([r, rx, rz], i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0025, 6, 200), iriMat({ base: 0.5, rim: 0.4, scan: false })); m.rotation.set(Math.PI / 2 + rx, 0, rz); m.userData.s = 0.04 + i * 0.02; rings.add(m); });
    // star motes
    const sp = new Float32Array(500 * 3); for (let i = 0; i < 500; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(3 + Math.random() * 6); sp.set([v.x, v.y, v.z], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfe8ff', size: 0.02, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })));

    // ---------- camera + interaction ----------
    let hw = 0.5625; const fit = () => { const w = el.clientWidth, h = el.clientHeight; hw = w / h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dotMat.uniforms.uPx.value = h / 300 * Math.min(2, devicePixelRatio || 1); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el);
    const off = { x: 0, y: 0 }; let idle = 0, raf = 0, curZ = 1; const t0 = performance.now();
    const loop = () => {
      const { zoom: Z, tilt: T, progress: P } = ext.current; const time = (performance.now() - t0) / 1000;
      tickMats(scene, time); arcMat.uniforms.uP.value = P; dotMat.uniforms.uTime.value = time;
      const pl = gi(P) as LL; const pp = arcAt(P); bead.position.copy(pp); halo.position.copy(pp); halo.scale.setScalar(0.18 + Math.sin(time * 2.4) * 0.03);
      if (performance.now() - idle > 2500) { off.x *= 0.95; off.y *= 0.95; }
      // face the plane; tilt and drag swing the view
      world.rotation.order = 'XYZ'; world.rotation.y = -pl[0] * D + off.x + T.y * 0.012; world.rotation.x = pl[1] * D + off.y + T.x * 0.01 - 0.25;
      rings.children.forEach(r => { r.rotation.z += (r.userData.s as number) * 0.01; });
      curZ += (Z - curZ) * 0.1;
      const zk = (curZ - 1) / 2.5; holder.position.set(0, 0.32 * (1 - zk), -0.3 + zk * 1.75); offAxis(cam, hw, 1, T);
      renderer.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    let down: { x: number; y: number; ox: number; oy: number } | null = null; const pts = new Map<number, { x: number; y: number }>(); let pinch0 = 0, z0 = 1;
    const cv = renderer.domElement;
    cv.addEventListener('pointerdown', e => { e.stopPropagation(); cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); idle = performance.now();
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = ext.current.zoom; down = null; } else down = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y }; });
    cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); idle = performance.now();
      if (pts.size === 2) { const [a, b] = [...pts.values()]; ext.current.onZoom?.(Math.max(1, Math.min(3.5, z0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch0))); return; }
      if (down) { off.x = down.ox + (e.clientX - down.x) * 0.006; off.y = Math.max(-1, Math.min(1, down.oy + (e.clientY - down.y) * 0.006)); } });
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) down = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); el.removeChild(cv); };
  }, []);

  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
