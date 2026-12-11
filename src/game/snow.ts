/**
 * Snow on the things of a world in its winter (WORLD-31, docs/worlds/seasons.md «Что видно в каждом месте»): the colour
 * of what faces the sky goes to the white of snow - roofs, caps of mushrooms, crowns, stones, the tops of fences -
 * patchy by a noise, the sides keep their own. The material's own shader: no draw call, no triangle, no texture.
 *
 * `snowCover(m)` chains into the material's own onBeforeCompile (as ./cloud-shade.ts does) with a cache key of its own;
 * a material given it shows the snow only while `uSnow` (./season.ts) is 1 - the winter of the world entered - so a
 * material a world shares with another (the hub's, a kit's) is white in this one only. The heroine, the residents and
 * the creatures are never given it (`coverScene` passes skinned meshes, glows, water and what is marked `noSnow`).
 */
import * as THREE from 'three';
import { uSnow } from './season';

/**
 * The snow's colour (linear): a white a touch blue, so it reads as snow next to white walls - and under the bloom's
 * threshold lit (src/core/renderer.ts, 0.9): a white of 0.92-1 glowed on the crowns and the bushes into blurs of cotton
 * at q2 (the pictures of 2026-12-11).
 */
export const SNOW = { color: [0.66, 0.7, 0.78] as const, from: 0.45, to: 0.8 };

/**
 * How much snow a flower takes (`userData.snowK`): a frost on its petals, its colour kept - the red of Pip's beds, the
 * drifts the butterflies and the magic need (WORLD-31 step 1: no flower is hidden in the winter).
 */
export const FLOWER_FROST = 0.22;

const NOISE = `
float snowHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float snowNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), u.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;

/** The materials given the snow (the test reads it: a hundred things of one material - one entry). */
const covered = new WeakSet<THREE.Material>();
export const snowState = { count: 0 };

/** `k`: how much of the snow it takes (1 - all; a flower's 0.25 is a frost that keeps its colour). */
export function snowCover<M extends THREE.MeshStandardMaterial>(m: M, k = 1): M {
  if (covered.has(m)) return m;
  covered.add(m); snowState.count++;
  const own = m.onBeforeCompile;
  const before = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, renderer) => {
    own.call(m, sh, renderer);
    sh.uniforms.uSnow = uSnow;
    sh.vertexShader = 'varying vec3 vSnowN;\nvarying vec3 vSnowW;\n' + sh.vertexShader
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
  {
    vec3 sn = objectNormal;
    #ifdef USE_BATCHING
      sn = mat3(batchingMatrix) * sn;
    #endif
    #ifdef USE_INSTANCING
      sn = mat3(instanceMatrix) * sn;
    #endif
    vSnowN = normalize(mat3(modelMatrix) * sn);
  }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  {
    vec4 sp = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      sp = batchingMatrix * sp;
    #endif
    #ifdef USE_INSTANCING
      sp = instanceMatrix * sp;
    #endif
    vSnowW = (modelMatrix * sp).xyz;
  }`);
    sh.fragmentShader = `uniform float uSnow;\nvarying vec3 vSnowN;\nvarying vec3 vSnowW;\n${NOISE}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (uSnow > 0.5) {
    float sn = snowNoise(vSnowW.xz * 1.7) * 0.6 + snowNoise(vSnowW.xz * 5.3 + 3.1) * 0.4;
    float up = smoothstep(${SNOW.from.toFixed(2)}, ${SNOW.to.toFixed(2)}, normalize(vSnowN).y + (sn - 0.5) * 0.35);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${SNOW.color.map((c) => c.toFixed(2)).join(', ')}), up * ${k.toFixed(2)});
  }`);
  };
  m.customProgramCacheKey = () => `${before}|snow${k}`;
  m.needsUpdate = true;
  return m;
}

/** What never takes snow: a mesh of a character, a glow, the water, and anything marked by its world. */
export function snowless(o: THREE.Object3D, m: THREE.Material): boolean {
  if ((o as THREE.SkinnedMesh).isSkinnedMesh || o.userData.noSnow || m.userData.noSnow) return true;
  if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return true;
  const s = m as THREE.MeshStandardMaterial;
  if (s.transparent || s.userData.magicGlow || s.userData.daytimeLamp || s.userData.daytimeCloud) return true;
  return s.emissiveIntensity > 0.5 && s.emissive.getHex() !== 0;
}

/**
 * Gives the snow to every thing of `root` that may take it (once the world's things are built): returns how many
 * materials took it. A mesh's `userData.snowK` gives it less (a flower keeps its colour under a frost; 0 - none, in
 * every thing of its material). A thing `skip` names, or one hung under a bone (a character's crown, the cat's satchel), is passed
 * with all its children, and a material it wears takes no snow anywhere.
 */
export function coverScene(root: THREE.Object3D, skip: (o: THREE.Object3D) => boolean = () => false): number {
  let n = 0;
  const kept = new Set<THREE.Material>(); // a material of a skipped thing stays bare everywhere (a cloth shared with a dress)
  const off = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (skip(p) || (p as THREE.Bone).isBone) return true;
    return false;
  };
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // a thing that takes no snow at all (`snowK` 0: the red of Pip's beds) keeps its material bare as a skipped one
    if (off(o) || mesh.userData.snowK === 0) for (const m of [mesh.material].flat()) kept.add(m);
    else meshes.push(mesh);
  });
  // a thing asking for less snow (`userData.snowK`, a flower) comes first: a material it shares takes its frost
  meshes.sort((a, b) => (a.userData.snowK ?? 1) - (b.userData.snowK ?? 1));
  for (const mesh of meshes) {
    const o = mesh;
    for (const m of [mesh.material].flat()) {
      if (kept.has(m) || snowless(o, m)) continue;
      if (!covered.has(m)) n++;
      snowCover(m as THREE.MeshStandardMaterial, o.userData.snowK ?? 1);
    }
  }
  return n;
}
