// Shared holographic material: iridescent fresnel (pink → violet → cyan shifting with view angle), scanlines.
import * as THREE from 'three';

export const IRI_VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;

// hue palette: cyan #00AFCB → violet → pink → back, mixed toward white at the rim
export const IRI_FN = `vec3 iri(float h){ h = fract(h);
  vec3 a = vec3(0.0,0.69,0.80), b = vec3(0.55,0.45,1.0), c = vec3(1.0,0.55,0.85), d = vec3(0.55,0.95,1.0);
  return h < .25 ? mix(a,b,h*4.) : h < .5 ? mix(b,c,(h-.25)*4.) : h < .75 ? mix(c,d,(h-.5)*4.) : mix(d,a,(h-.75)*4.); }`;

export const iriMat = (opts: { base?: number; rim?: number; scan?: boolean } = {}) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uBoost: { value: 0 }, uBase: { value: opts.base ?? 0.06 }, uRim: { value: opts.rim ?? 0.9 }, uScan: { value: opts.scan === false ? 0 : 1 } },
  vertexShader: IRI_VERT,
  fragmentShader: `uniform float uTime; uniform float uBoost; uniform float uBase; uniform float uRim; uniform float uScan; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    ${IRI_FN}
    void main(){ vec3 n = normalize(vN); float f = pow(1.0 - abs(dot(n, normalize(vV))), 2.0);
      float scan = mix(1.0, 0.82 + 0.18 * sin(vW.y * 150.0 - uTime * 3.0), uScan);
      vec3 col = iri(f * 0.9 + dot(n, vec3(.25,.55,.15)) * .35 + uTime * 0.04);
      col = mix(col, vec3(1.0), f * f * 0.5 + uBoost * 0.4);
      float a = (uBase + f * uRim) * scan * (1.0 + uBoost);
      gl_FragColor = vec4(col * a, a); }`,
});

export const tickMats = (root: THREE.Object3D, time: number) => root.traverse(o => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined; if (m && (m as any).uniforms?.uTime) m.uniforms.uTime.value = time; });
