import * as THREE from 'three';
import { staticGeo } from '../../core/assets';
import { fbm, mulberry32, vnoise } from '../../core/util';
import { instanced, type Placement } from '../../core/instancing';
import { propMaterial, uTime } from '../../core/materials';

/**
 * The look of a meadow (WORLD-29, 2026-12-06): the sky, its haze and lights, the motes of light, the clouds and the
 * grass of the first world, shared with «Моя галявина» - the child's favourite world is the first one, «более
 * детализирован» (the customer's answer 9). The first world calls these with its own numbers (src/worlds/fairy/sky.ts,
 * ./scenery.ts); nothing here knows that world (./meadow.test.ts).
 */

/** How many things of a part the magic of a world (src/worlds/fairy/magic.ts) shows: with none of it, and whole. */
export interface MagicCount { base: number; full: number }
/** How bright a material the magic lights from within: with none of it, and whole. */
export interface MagicGlow { base: number; full: number }
/** The sky, the haze and the light of a meadow: with no magic and with all of it. */
export interface SkyLook {
  readonly fog: readonly [string, string]; readonly fogNear: number; readonly fogFar: readonly [number, number];
  readonly hemi: readonly [number, number]; readonly sun: readonly [number, number];
}

/** The sky (its shader's `uGlow` is the magic of the world), the haze and the two lights. */
export function skyDome(scene: THREE.Scene, look: SkyLook, radius: number) {
  const fog = new THREE.Fog(look.fog[0], look.fogNear, look.fogFar[0]);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      // uFog is the haze's own colour (the magic changes it, ./magic.ts): the sky at and below the horizon is that
      uniforms: { uGlow: { value: 0 }, uFog: { value: fog.color } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        varying vec3 vDir; uniform float uGlow; uniform vec3 uFog;
        void main(){
          float h = clamp(vDir.y, -0.1, 1.0);
          vec3 horizon = mix(vec3(1.0, 0.86, 0.80), vec3(1.0, 0.86, 0.90), uGlow);
          vec3 mid = mix(vec3(0.62, 0.84, 1.0), vec3(0.86, 0.80, 1.0), uGlow);
          vec3 top = mix(vec3(0.30, 0.58, 0.98), vec3(0.42, 0.56, 1.0), uGlow);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.28, h));
          c = mix(c, top, smoothstep(0.25, 0.95, h));
          vec3 sunDir = normalize(vec3(0.45, 0.62, 0.35));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          c += vec3(1.0, 0.9, 0.7) * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * (0.28 + 0.3 * uGlow));
          c += vec3(1.0, 0.82, 0.55) * uGlow * 0.12 * (1.0 - smoothstep(0.0, 0.35, h));
          c = mix(uFog, c, smoothstep(0.0, 0.16, vDir.y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -10;
  // round whatever camera draws it, inside its far plane (the camera's reach, ../index.ts): its size is set there
  sky.frustumCulled = false;
  sky.onBeforeRender = (_r, _s, cam) => { sky.position.copy(cam.position); sky.updateMatrixWorld(); };
  scene.add(sky);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight('#d6ecff', '#d2dcae', look.hemi[0]);
  const sun = new THREE.DirectionalLight('#fff1d6', look.sun[0]);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const cam = sun.shadow.camera;
  cam.left = -26; cam.right = 26; cam.top = 26; cam.bottom = -26; cam.near = 1; cam.far = 120;
  scene.add(hemi, sun, sun.target);
  return { sky, sun, hemi, fog, sunOffset: new THREE.Vector3(0.45, 0.62, 0.35).multiplyScalar(60) };
}

/**
 * Floating motes of light that always surround the player (wrapped in the shader, no CPU work). `count` of them are
 * drawn with no magic; the buffer holds `extra` times more after them, drawn as the magic comes back.
 */
export function motes(scene: THREE.Scene, count: number, extra: number) {
  const rnd = mulberry32(11);
  const all = count + Math.round(count * extra);
  const pos = new Float32Array(all * 3), seed = new Float32Array(all);
  for (let i = 0; i < all; i++) {
    pos[i * 3] = rnd() * 60; pos[i * 3 + 1] = 0.3 + rnd() * 5; pos[i * 3 + 2] = rnd() * 60; seed[i] = rnd() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uCenter = { value: new THREE.Vector3() };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime, uCenter, uScale: { value: 1 } },
    vertexShader: `
      uniform float uTime; uniform vec3 uCenter; uniform float uScale; attribute float aSeed; varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uTime * 0.3 + aSeed) * 1.5; p.z += cos(uTime * 0.23 + aSeed * 1.3) * 1.5;
        p.y += sin(uTime * 0.5 + aSeed * 2.0) * 0.6;
        p.xz = uCenter.xz + mod(p.xz - uCenter.xz + 30.0, 60.0) - 30.0;
        p.y += uCenter.y;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vA = (0.45 + 0.55 * sin(uTime * 2.0 + aSeed * 7.0)) * smoothstep(30.0, 18.0, length(p.xz - uCenter.xz));
        gl_PointSize = uScale * (0.10 + 0.10 * fract(aSeed)) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.7) * a * a * vA, 1.0);
      }`,
  });
  geo.setDrawRange(0, count);
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.magicCount = { base: count, full: all } satisfies MagicCount;
  scene.add(pts);
  return { uCenter, uScale: mat.uniforms.uScale };
}

/** Drifting clouds; returns an updater. */
export async function clouds(scene: THREE.Scene) {
  const geos = await Promise.all([1, 2, 3].map((i) => staticGeo(`platformer_game_pack/Cloud_${i}`, 5)));
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffe9f2', emissiveIntensity: 0.35, roughness: 1, fog: false });
  mat.userData.magicGlow = { base: 0.35, full: 0.6 } satisfies MagicGlow;       // lit from within by the magic
  const rnd = mulberry32(8);
  const clouds = Array.from({ length: 16 }, (_, i) => {
    const mesh = new THREE.Mesh(geos[i % 3], mat);
    const a = rnd() * 6.28, r = 60 + rnd() * 120;
    mesh.position.set(Math.cos(a) * r, 38 + rnd() * 30, Math.sin(a) * r);
    mesh.scale.setScalar(1.5 + rnd() * 2.5);
    mesh.rotation.y = rnd() * 6.28;
    scene.add(mesh);
    return { mesh, speed: 0.4 + rnd() * 0.6 };
  });
  return (dt: number) => {
    for (const c of clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 200) c.mesh.position.x = -200;
    }
  };
}

/**
 * One draw call of wind-blown grass tufts around a meadow: within `radius` of its middle, on `ground`, never where `skip`
 * says (a path, a pond).
 */
export function grassTufts(scene: THREE.Scene, count: number, o: { ground: (x: number, z: number) => number; radius: number; skip: (x: number, z: number) => boolean }) {
  const rnd = mulberry32(5);
  const blades = 5, v: number[] = [], c: number[] = [], nrm: number[] = [];
  const base = new THREE.Color('#6cc254'), tip = new THREE.Color('#c9ee7c');
  for (let b = 0; b < blades; b++) {
    const a = rnd() * 6.28, ox = (rnd() - 0.5) * 0.34, oz = (rnd() - 0.5) * 0.34, h = 0.16 + rnd() * 0.2, w = 0.035;
    const lx = Math.cos(a) * 0.14, lz = Math.sin(a) * 0.14, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    v.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + lx, h, oz + lz, ox + px, 0, oz + pz, ox - px, 0, oz - pz, ox + lx, h, oz + lz);
    for (let k = 0; k < 2; k++) {
      c.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
      nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  const mat = propMaterial(3.2, { roughness: 1 });
  const items: Placement[] = [];
  let t = 0;
  while (items.length < count && t++ < count * 8) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * o.radius;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (o.skip(x, z)) continue;
    if (vnoise(x * 0.35, z * 0.35) < 0.3) continue;
    items.push({ x, z, s: 0.8 + rnd() * 0.9, rot: rnd() * 6.28 });
  }
  const tints = items.map((it) => new THREE.Color().setHSL(0.24 + fbm(it.x * 0.06, it.z * 0.06, 2) * 0.1, 0.2, 0.86 + rnd() * 0.14));
  instanced(scene, o.ground, geo, mat, items, false, tints, undefined, 38);
}
