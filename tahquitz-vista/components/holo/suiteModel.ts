// suiteModel — one first-class suite, built once and shared by Seat, Lights and the Crew cabin.
// Physically based: cream stitched leather, glossy white shell, navy base, walnut console, brushed metal, light line.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { iriMat } from './holoMat';

export type SeatPart = 'headrest' | 'seatback' | 'seat' | 'footrest';
export const PARTS: SeatPart[] = ['headrest', 'seatback', 'seat', 'footrest'];
export type SeatPose = Record<SeatPart, number>;
export const UPRIGHT: SeatPose = { headrest: 0.5, seatback: 0, seat: 0, footrest: 0 };

export function buildSuite(opts: { screen?: boolean; lite?: boolean } = {}) {
  const leather = () => new THREE.MeshPhysicalMaterial({ color: '#ebe3d5', roughness: 0.6, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff4e0'), clearcoat: 0.08, emissive: new THREE.Color('#7fd8ff'), emissiveIntensity: 0 });
  const shellM = new THREE.MeshPhysicalMaterial({ color: '#f4f5f8', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
  const navyM = new THREE.MeshPhysicalMaterial({ color: '#0d1a4a', roughness: 0.45, clearcoat: 0.4 });
  const wood = new THREE.MeshStandardMaterial({ color: '#5a3b26', roughness: 0.38 });
  const metal = new THREE.MeshStandardMaterial({ color: '#c8cad1', metalness: 1, roughness: 0.28 });
  const lineM = new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color('#9ad9ff'), emissiveIntensity: 2 });
  const seg = opts.lite ? 3 : 6;
  const rb = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, seg, r);

  const group = new THREE.Group();
  const parts: Record<SeatPart, THREE.Mesh[]> = { headrest: [], seatback: [], seat: [], footrest: [] };
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, part?: SeatPart) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m);
    if (part) { parts[part].push(m); m.userData.part = part; const o = new THREE.Mesh(geo, iriMat({ base: 0.12, rim: 1.1, scan: false })); o.scale.setScalar(1.012); o.visible = false; o.renderOrder = 3; m.add(o); overlays[part].push(o); }
    return m; };
  const overlays: Record<SeatPart, THREE.Mesh[]> = { headrest: [], seatback: [], seat: [], footrest: [] };
  // iridescent brushed-metal seams between the moving parts, so each part reads clearly; the colour shifts with the view
  const seamM = new THREE.MeshPhysicalMaterial({ color: '#dfe6ff', metalness: 1, roughness: 0.18, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [250, 800], clearcoat: 1 });

  // curved privacy shell (behind the seat) with a light line on top
  const arc = new THREE.Shape(); const R1 = 1.15, R2 = 1.22, a0 = Math.PI * 0.08, a1 = Math.PI * 0.92;
  arc.absarc(0, 0, R2, a0, a1, false); arc.absarc(0, 0, R1, a1, a0, true);
  const shell = add(new THREE.ExtrudeGeometry(arc, { depth: 1.2, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: opts.lite ? 24 : 64 }), shellM, group);
  shell.rotation.x = -Math.PI / 2; shell.position.set(0, 0, -0.05);
  const line = add(new THREE.TorusGeometry(1.185, 0.006, 6, 100, a1 - a0), lineM, group); line.rotation.x = -Math.PI / 2; line.rotation.z = a0; line.position.set(0, 1.235, -0.05);
  // console + walnut top
  add(rb(0.34, 0.58, 1.0, 0.04), shellM, group).position.set(0.72, 0.29, 0.05);
  const top = add(rb(0.38, 0.03, 1.04, 0.012), wood, group); top.position.set(0.72, 0.6, 0.05);
  if (opts.screen !== false) {
    const scrM = new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.1, emissive: new THREE.Color('#fff'), emissiveIntensity: 0.8 });
    scrM.emissiveMap = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 144; const g = c.getContext('2d')!; const gr = g.createLinearGradient(0, 0, 256, 144); gr.addColorStop(0, '#05164D'); gr.addColorStop(0.5, '#3b49c9'); gr.addColorStop(1, '#00AFCB'); g.fillStyle = gr; g.fillRect(0, 0, 256, 144); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const scr = add(rb(0.62, 0.36, 0.03, 0.012), scrM, group); scr.position.set(0, 0.95, 1.32);
    add(rb(0.66, 0.4, 0.02, 0.012), navyM, group).position.set(0, 0.95, 1.345);
  }
  add(rb(0.6, 0.36, 0.5, 0.08), leather(), group).position.set(0, 0.18, 1.12); // ottoman
  add(rb(0.64, 0.24, 0.72, 0.05), navyM, group).position.set(0, 0.12, 0.05);   // base
  const seatG = new THREE.Group(); group.add(seatG); seatG.position.set(0, 0.32, 0.05);
  const seatMat = leather(); add(rb(0.62, 0.15, 0.7, 0.07), seatMat, seatG, 'seat');
  if (!opts.lite) for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.005, 0.003, 0.62), new THREE.MeshStandardMaterial({ color: '#cfc6b6', roughness: 0.9 }), seatG).position.set(i * 0.11, 0.076, 0);
  const backP = new THREE.Group(); seatG.add(backP); backP.position.set(0, 0.05, -0.34);
  const seam = (parent: THREE.Object3D, w: number, y: number, z: number) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, w, 20), seamM); r.rotation.z = Math.PI / 2; r.position.set(0, y, z); r.castShadow = true; parent.add(r); return r; };
  seam(seatG, 0.64, 0.06, -0.36);
  const backMat = leather(); add(rb(0.6, 0.85, 0.16, 0.08), backMat, backP, 'seatback').position.set(0, 0.42, 0);
  add(rb(0.5, 0.3, 0.06, 0.05), backMat, backP, 'seatback').position.set(0, 0.28, 0.09);
  const headP = new THREE.Group(); backP.add(headP); headP.position.set(0, 0.86, 0); seam(backP, 0.5, 0.86, 0.02);
  const headMat = leather(); add(rb(0.4, 0.22, 0.15, 0.08), headMat, headP, 'headrest').position.set(0, 0.11, 0.03);
  [-0.22, 0.22].forEach(x => add(rb(0.07, 0.2, 0.16, 0.03), headMat, headP, 'headrest').position.set(x, 0.11, 0.06));
  const footP = new THREE.Group(); seatG.add(footP); footP.position.set(0, -0.02, 0.35); seam(seatG, 0.6, -0.02, 0.37);
  const footMat = leather(); add(rb(0.58, 0.46, 0.1, 0.05), footMat, footP, 'footrest').position.set(0, -0.23, 0.02);
  [-0.37, 0.37].forEach(x => { add(rb(0.1, 0.12, 0.62, 0.04), shellM, seatG).position.set(x, 0.15, -0.02); add(rb(0.105, 0.008, 0.6, 0.003), metal, seatG).position.set(x, 0.212, -0.02); });
  const partMats: Record<SeatPart, THREE.MeshPhysicalMaterial> = { headrest: headMat, seatback: backMat, seat: seatMat, footrest: footMat };

  const setPose = (p: SeatPose) => {
    seatG.position.z = 0.05 + p.seat * 0.22; backP.rotation.x = -(0.2 + p.seatback * 1.2);
    headP.rotation.x = 0.35 - p.headrest * 0.7; footP.rotation.x = -p.footrest * 1.45;
  };
  setPose(UPRIGHT);
  const setHighlight = (p: SeatPart | null, k: number) => PARTS.forEach(q => overlays[q].forEach(o => { o.visible = q === p && k > 0.01; (o.material as THREE.ShaderMaterial).uniforms.uBoost.value = k; }));
  return { group, parts, partMats, setPose, setHighlight, anchors: { reading: new THREE.Vector3(-0.55, 1.15, -0.25), table: new THREE.Vector3(0.72, 0.62, 0.3), strip: new THREE.Vector3(0, 1.24, -1.2) } };
}
