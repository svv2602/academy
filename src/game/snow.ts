/**
 * The seasons on the things of a world (WORLD-31, docs/worlds/seasons.md «Что видно в каждом месте»), in the material's own
 * shader: no draw call, no triangle, no texture, one program a material whatever the season (`uSeason`, ./season.ts).
 *   - the winter: the colour of what faces the sky goes to the snow - roofs, caps of mushrooms, crowns, stones, the tops of
 *     fences - patchy by a noise, the sides keep their own; its colour is the place's (`uSnowTint`, ./season.ts SNOW_TINT);
 *   - the spring and the autumn change the leaves only: a material marked leafy (`markLeafy`, by the names of its world's
 *     crowns; or a mesh's `userData.leafK` - the undergrowth, less) - and in it only the green of its colour, so a trunk
 *     in the same texture stays a trunk. The spring dots the crowns with pink and white blossom, the autumn turns them
 *     yellow, orange and red by a noise, some of them kept green. Nothing else is touched: a green roof or door, a
 *     resident's dress keep their colour (never marked). A place whose summer is its own (./season.ts SUMMER_LOOK) has
 *     the green of its leaves deeper and fuller in the summer (`LEAVES.summer`).
 *
 * `snowCover(m)` chains into the material's own onBeforeCompile (as ./cloud-shade.ts does) with a cache key of its own;
 * a material given it shows the snow only while `uSnow` (./season.ts) is 1 - the winter of the world entered - so a
 * material a world shares with another (the hub's, a kit's) is white in this one only. The heroine, the residents and
 * the creatures are never given it (`coverScene` passes skinned meshes, glows, water and what is marked `noSnow`).
 */
import * as THREE from 'three';
import { uTier } from '../core/materials';
import { SNOW_FILL_GLSL, uSeason, uSnow, uSnowFill, uSnowTint } from './season';
import { HASH_GLSL } from '../core/shader-hash';

/**
 * The snow's colour (linear): a white a touch blue, so it reads as snow next to white walls - and under the bloom's
 * threshold lit (src/core/renderer.ts, 0.9): a white of 0.92-1 glowed on the crowns and the bushes into blurs of cotton
 * at q2 (the pictures of 2026-12-11).
 */
export const SNOW = { from: 0.45, to: 0.8 };

/**
 * The colours of the leaves (linear, under the bloom's threshold lit): the blossom of the spring, pink and white; the
 * autumn's yellow, orange and red - its colour takes the brightness of the leaf it replaces (shade kept); `summer` - the
 * deeper green of a summer of its own, a factor on the leaf's colour (brightness kept). `bloom` - the
 * share of a crown in flower, `green` - the share of the crowns the autumn leaves green.
 */
export const LEAVES = {
  pink: [0.86, 0.42, 0.56], white: [0.8, 0.74, 0.78],
  yellow: [0.78, 0.52, 0.05], orange: [0.76, 0.26, 0.04], red: [0.56, 0.1, 0.05],
  summer: [0.7, 1.1, 0.6],
  bloom: 0.55, green: 0.2,
} as const;

/** The names of a crown's materials in the kits (nature_pack: Leaves, Green, DarkGreen): `markLeafy` takes these. */
export const LEAF_NAME = /leaf|leaves|foliage|green/i;

/**
 * Marks the leaf cards of instanced trees (src/core/instancing.ts instancedParts: a part cut out of its texture by alpha
 * is a card of leaves, its trunk is not): `cells` - those of the trees a world names deciduous. Returns how many.
 */
export function markLeafCards(cells: readonly { mesh: THREE.Mesh }[]): number {
  let n = 0;
  for (const { mesh } of cells) for (const m of [mesh.material].flat()) if (!m.userData.leafy && m.alphaTest > 0) { m.userData.leafy = true; n++; }
  return n;
}

/**
 * Marks the leaves of `root` - a thing its world names a deciduous tree or a bush (never a spruce, never a house): the
 * materials of it named by LEAF_NAME, or all of them (`all`). To be called before `coverScene`. Returns how many.
 */
export function markLeafy(root: THREE.Object3D, all = false): number {
  let n = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    for (const m of [mesh.material].flat()) if (!m.userData.leafy && (all || LEAF_NAME.test(m.name))) { m.userData.leafy = true; n++; }
  });
  return n;
}

/**
 * How much snow a flower takes (`userData.snowK`): a frost on its petals, its colour kept - the red of Pip's beds, the
 * drifts the butterflies and the magic need (WORLD-31 step 1: no flower is hidden in the winter).
 */
export const FLOWER_FROST = 0.22;

const NOISE = `${HASH_GLSL}
// the corners of the lattice: the integer hash (src/core/shader-hash.ts), the same on every GPU
float snowHash(vec2 p) { return pcg12(p); }
float snowNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), u.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;

/** The materials given the snow (the test reads it: a hundred things of one material - one entry). */
const covered = new WeakSet<THREE.Material>();
export const snowState = { count: 0 };

const v3 = (c: readonly number[]) => `vec3(${c.map((x) => x.toFixed(2)).join(', ')})`;
/** The spring and the autumn on the green of a leaf (`leaf` - how much: 1 a crown, less the undergrowth). */
const leavesOf = (leaf: number) => `
  else if (uSeason > 1.5) {
    vec3 lc = diffuseColor.rgb;
    float lum = dot(lc, vec3(0.3, 0.59, 0.11));
    float green = smoothstep(0.0, 0.05, lc.g - max(lc.r, lc.b));
    if (uSeason < 2.5) {
      float b = snowNoise(vSnowW.xz * 4.1 + vSnowW.y * 2.3) * 0.7 + snowNoise(vSnowW.xz * 9.7 - vSnowW.y * 5.1) * 0.3;
      float spot = smoothstep(${(1 - LEAVES.bloom - 0.06).toFixed(2)}, ${(1 - LEAVES.bloom + 0.06).toFixed(2)}, b) * step(-0.35, normalize(vSnowN).y);
      vec3 bloom = mix(${v3(LEAVES.pink)}, ${v3(LEAVES.white)}, step(0.45, snowNoise(vSnowW.xz * 0.45 + 7.0)));
      diffuseColor.rgb = mix(lc * vec3(1.0, 1.05, 0.95), bloom * clamp(lum * 3.5, 0.6, 1.0), spot * green * ${leaf.toFixed(2)});
    } else if (uSeason < 3.5) {
      float n = snowNoise(vSnowW.xz * 0.33 + vSnowW.y * 0.15) * 0.75 + snowNoise(vSnowW.xz * 2.7) * 0.25;
      vec3 au = mix(mix(${v3(LEAVES.yellow)}, ${v3(LEAVES.orange)}, smoothstep(0.32, 0.6, n)), ${v3(LEAVES.red)}, smoothstep(0.72, 0.9, n));
      au *= lum / max(dot(au, vec3(0.3, 0.59, 0.11)), 0.001) * 1.15;
      float turned = smoothstep(${LEAVES.green.toFixed(2)}, ${(LEAVES.green + 0.12).toFixed(2)}, snowNoise(vSnowW.xz * 0.12 + 11.0));
      diffuseColor.rgb = mix(lc, au, green * turned * ${leaf.toFixed(2)});
    } else {
      // the summer of a place made for it (./season.ts SUMMER_LOOK): the green deeper and fuller, its brightness kept
      vec3 su = lc * ${v3(LEAVES.summer)};
      su *= lum / max(dot(su, vec3(0.3, 0.59, 0.11)), 0.001);
      diffuseColor.rgb = mix(lc, su, green * ${leaf.toFixed(2)});
    }
  }`;

/**
 * `k`: how much of the snow it takes (1 - all; a flower's 0.25 is a frost that keeps its colour); `leaf`: how much the
 * spring and the autumn change its green (0 - not a leaf: nothing but the snow).
 */
export function snowCover<M extends THREE.MeshStandardMaterial>(m: M, k = 1, leaf = 0): M {
  if (covered.has(m)) return m;
  covered.add(m); snowState.count++;
  const own = m.onBeforeCompile;
  const before = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, renderer) => {
    own.call(m, sh, renderer);
    sh.uniforms.uSnow = uSnow; sh.uniforms.uSeason = uSeason; sh.uniforms.uSnowTint = uSnowTint; sh.uniforms.uSnowFill = uSnowFill; sh.uniforms.uSnowTier = uTier;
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
    sh.fragmentShader = `uniform float uSnow;\nuniform float uSeason;\nuniform vec3 uSnowTint;\n${SNOW_FILL_GLSL}varying vec3 vSnowN;\nvarying vec3 vSnowW;\n${NOISE}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float snowUp = 0.0;
  if (uSnow > 0.5) {
    float sn = snowNoise(vSnowW.xz * 1.7) * 0.6 + snowNoise(vSnowW.xz * 5.3 + 3.1) * 0.4;
    float up = smoothstep(${SNOW.from.toFixed(2)}, ${SNOW.to.toFixed(2)}, normalize(vSnowN).y + (sn - 0.5) * 0.35);
    diffuseColor.rgb = mix(diffuseColor.rgb, uSnowTint, up * ${k.toFixed(2)});
    snowUp = up * ${k.toFixed(2)};
  }${leaf > 0 ? leavesOf(leaf) : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += uSnowFill * snowUp;`)
      .replace('#include <opaque_fragment>', `outgoingLight = snowUnderBloom(outgoingLight, snowUp);
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = leaf > 0 ? () => `${before}|snow${k}|leaf${leaf}` : () => `${before}|snow${k}`;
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
      snowCover(m as THREE.MeshStandardMaterial, o.userData.snowK ?? 1, m.userData.leafy ? 1 : (o.userData.leafK ?? 0));
    }
  }
  return n;
}
