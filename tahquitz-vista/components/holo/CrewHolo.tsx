'use client';
// CrewHolo — after a crew call, a holographic crew member walks toward you out of the depth of the screen,
// slows, and gives a small wave. Iridescent hologram material with scanlines, a light pool on the floor.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { iriMat, tickMats } from './holoMat';

export default function CrewHolo() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    el.appendChild(renderer.domElement); renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';
    const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); cam.position.set(0, 1.45, 4.2); cam.lookAt(0, 1.05, 0);

    const body = new THREE.Group(); scene.add(body);
    const mat = () => iriMat({ base: 0.12, rim: 1.0 });
    const cap = (r: number, l: number) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 16), mat());
    const limb = (parent: THREE.Object3D, x: number, y: number, r: number, l1: number, l2: number) => {
      const top = new THREE.Group(); top.position.set(x, y, 0); parent.add(top);
      const a = cap(r, l1); a.position.y = -l1 / 2 - r; top.add(a);
      const knee = new THREE.Group(); knee.position.y = -l1 - r * 1.6; top.add(knee);
      const b = cap(r * 0.85, l2); b.position.y = -l2 / 2 - r; knee.add(b);
      return { top, knee };
    };
    // torso (tapered uniform jacket), head, neck
    const hip = new THREE.Group(); hip.position.y = 0.95; body.add(hip);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.62, 24, 1), mat()); torso.position.y = 0.36; hip.add(torso);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.22, 24, 1, true), mat()); skirt.position.y = -0.02; hip.add(skirt);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18), mat()); head.position.y = 0.86; head.scale.set(0.9, 1.08, 0.95); hip.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), mat()); hair.position.set(0, 0.88, -0.11); hip.add(hair);
    const neck = cap(0.04, 0.05); neck.position.y = 0.72; hip.add(neck);
    const legL = limb(hip, -0.09, -0.05, 0.055, 0.36, 0.38), legR = limb(hip, 0.09, -0.05, 0.055, 0.36, 0.38);
    const armL = limb(hip, -0.25, 0.62, 0.042, 0.26, 0.24), armR = limb(hip, 0.25, 0.62, 0.042, 0.26, 0.24);
    // floor light pool + projector ring
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), iriMat({ base: 0.25, rim: 0.2, scan: false })); pool.rotation.x = -Math.PI / 2; body.add(pool);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.64, 64), new THREE.MeshBasicMaterial({ color: '#bfefff', transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = -Math.PI / 2; body.add(ring);
    // particles rising off the figure
    const pp = new Float32Array(300 * 3); for (let i = 0; i < 300; i++) pp.set([(Math.random() - 0.5) * 0.7, Math.random() * 1.9, (Math.random() - 0.5) * 0.4], i * 3);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const parts = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#e6c8ff', size: 0.015, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); body.add(parts);

    const fit = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(el);
    const t0 = performance.now(); let raf = 0;
    const WALK = 4.2; // seconds to arrive
    const loop = () => {
      const t = (performance.now() - t0) / 1000; tickMats(scene, t);
      const k = Math.min(1, t / WALK), ease = 1 - Math.pow(1 - k, 2.2);
      body.position.z = -9 + ease * 9.6;                      // from deep in the screen to just in front
      const speed = 1 - ease, ph = t * 7.2;
      const sw = Math.sin(ph) * 0.55 * speed;
      legL.top.rotation.x = sw; legR.top.rotation.x = -sw;
      legL.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.7 * speed; legR.knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.7 * speed;
      armL.top.rotation.x = -sw * 0.8; armR.top.rotation.x = sw * 0.8;
      hip.position.y = 0.95 + Math.abs(Math.cos(ph)) * 0.03 * speed;
      // arrived: a small wave with the right arm
      if (k >= 1) { const w = t - WALK; armR.top.rotation.z = Math.min(1, w * 3) * 2.5; armR.knee.rotation.z = Math.sin(w * 7) * 0.35 * Math.min(1, w * 3); }
      parts.rotation.y = t * 0.3; (parts.material as THREE.PointsMaterial).opacity = 0.4 + 0.4 * speed;
      // hologram flicker
      body.visible = !(Math.random() < 0.015);
      renderer.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); el.removeChild(renderer.domElement); };
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
