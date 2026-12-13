import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uTier, uTime } from '../../core/materials';
import { HASH_GLSL } from '../../core/shader-hash';
import { mulberry32 } from '../../core/util';
import { MUTE_GLSL, uCaustic, uMute } from './terrain';

/**
 * The look of the sea's floor (the customer's «делаем все», 2026-12-07 ≈21:46: «камни», «кораллы», «водоросли», «даль»;
 * the look aimed at - «ок» 23:18 to a picture of an abyssal garden - lighter, in our faceted style):
 * - the rocks: faceted lumps in several shades with what grows on them - sponges, an anemone, barnacles - in their own
 *   geometry; their material draws their detail at three scales (blotches, cracks, chips; the finer ones fade with the
 *   distance, so nothing shimmers far off; the customer's «ок» 23:48 to the idea) and the sea's caustics on their tops;
 * - the open floor's corals: all five kinds of the reef, in lively colours (FLOOR_LIVELY);
 * All in the meshes there were: no draw call more for them.
 */

/** The open floor's corals: the reef's warmth, a little softer (the reef stays the brightest). */
export const FLOOR_LIVELY = ['#ff8fab', '#ffa86b', '#ffc65c', '#c9a0ff', '#7fe0d0', '#ff7fbf', '#ffe08a'] as const;

/** Each triangle its own corners (faceted), the colour of `c` on all of them. */
function painted(g: THREE.BufferGeometry, c: THREE.ColorRepresentation): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(p.attributes)) if (k !== 'position') p.deleteAttribute(k);
  const col = new THREE.Color(c), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return p;
}
function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts);
  if (!g) throw new Error('sea look: the parts did not merge');
  g.computeVertexNormals();
  return g;
}

/** The shades of a rock's faces: grey-teal, sandy, the green of what grows on its top. */
const ROCK_SHADES = ['#9fb0b4', '#8ea3a8', '#b7b4a2', '#a6b7ae', '#93a49c'];
const TOP_GREEN = '#7fa37f';

/** A rock with what grows on it, about the old rock's size (./life.ts rockGeometry: wider than high, 1 m round). */
export function richRockGeometry(seed = 5): THREE.BufferGeometry {
  const rnd = mulberry32(seed), g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute, seen = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let f = seen.get(k);
    if (f === undefined) { f = 0.78 + rnd() * 0.4; seen.set(k, f); }
    pos.setXYZ(i, pos.getX(i) * f * 1.15, pos.getY(i) * f * 0.7, pos.getZ(i) * f);
  }
  const body = (g.index ? g.toNonIndexed() : g).translate(0, 0.35, 0);
  body.computeVertexNormals();
  // each face its shade; a face looking up a little greener (what grows on a stone's top)
  const bp = body.getAttribute('position'), bn = body.getAttribute('normal'), col = new Float32Array(bp.count * 3), c = new THREE.Color();
  for (let t = 0; t < bp.count; t += 3) {
    const up = (bn.getY(t) + bn.getY(t + 1) + bn.getY(t + 2)) / 3;
    c.set(ROCK_SHADES[Math.floor(rnd() * ROCK_SHADES.length)]);
    if (up > 0.55) c.lerp(new THREE.Color(TOP_GREEN), 0.45);
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (t + k) * 3);
  }
  body.setAttribute('color', new THREE.BufferAttribute(col, 3));
  body.deleteAttribute('uv'); body.deleteAttribute('normal');
  const parts = [body];
  // on its top: two or three sponge tubes, an anemone, barnacles - each turned out of the rock
  const top = (x: number, z: number) => new THREE.Vector3(x, 0.35 + 0.62 * Math.sqrt(Math.max(0, 1 - (x * x) / 1.3 - z * z)), z);
  for (const [x, z, h, c2] of [[0.25, 0.15, 0.32, '#ffb347'], [0.38, -0.05, 0.22, '#ff8c5a'], [-0.1, 0.35, 0.26, '#ffd166']] as const) {
    const at = top(x, z);
    parts.push(painted(new THREE.CylinderGeometry(0.07, 0.09, h, 6, 1, true).translate(at.x, at.y + h / 2 - 0.04, at.z), c2));
    parts.push(painted(new THREE.TorusGeometry(0.07, 0.02, 3, 6).rotateX(Math.PI / 2).translate(at.x, at.y + h - 0.04, at.z), c2));
  }
  const an = top(-0.35, -0.2);
  parts.push(painted(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 6).translate(an.x, an.y + 0.03, an.z), '#ff7fbf'));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(painted(new THREE.ConeGeometry(0.02, 0.16, 3).translate(0, 0.08, 0).rotateZ(0.6).rotateY(a).translate(an.x + Math.cos(a) * 0.05, an.y + 0.08, an.z + Math.sin(a) * 0.05), '#ff9fd0'));
  }
  for (let i = 0; i < 6; i++) {
    const b = top(-0.4 + rnd() * 0.8, -0.45 + rnd() * 0.3);
    parts.push(painted(new THREE.ConeGeometry(0.045, 0.05, 5).translate(b.x, b.y, b.z), '#f2eee4'));
  }
  return merged(parts);
}

/**
 * The rocks' material: their colours from the vertices; their detail at three scales by the place in the world -
 * blotches (some 2 m), cracks (thin dark lines), chips (small light specks) - the finer ones fading out with the
 * distance (no shimmer far off); the sea's caustics on the faces looking up, as on the sand (./terrain.ts), muted with
 * the floor by the magic.
 */
export function rockMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  m.name = 'sea-rock';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime; sh.uniforms.uTier = uTier; sh.uniforms.uCaustic = uCaustic; sh.uniforms.uMute = uMute;
    sh.vertexShader = 'varying vec3 vRockW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vRockW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vRockW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
    sh.fragmentShader = `uniform float uTime;\nuniform float uTier;\nuniform float uCaustic;\nuniform float uMute;\nvarying vec3 vRockW;
${HASH_GLSL}
float rockNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(pcg13(i), pcg13(i + vec3(1, 0, 0)), f.x), mix(pcg13(i + vec3(0, 1, 0)), pcg13(i + vec3(1, 1, 0)), f.x), f.y);
  float b = mix(mix(pcg13(i + vec3(0, 0, 1)), pcg13(i + vec3(1, 0, 1)), f.x), mix(pcg13(i + vec3(0, 1, 1)), pcg13(i + vec3(1, 1, 1)), f.x), f.y);
  return mix(a, b, f.z);
}
` + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    float dist = distance(vRockW, cameraPosition);
    // blotches: some 2 m across, darker and lighter patches
    float big = rockNoise(vRockW * 0.55);
    diffuseColor.rgb *= 0.84 + 0.3 * big;
    // cracks: thin dark lines where a warped noise crosses its middle, gone by 25 m
    float mid = smoothstep(25.0, 9.0, dist);
    float cr = abs(rockNoise(vRockW * 2.3 + rockNoise(vRockW * 1.1) * 1.5) - 0.5);
    diffuseColor.rgb *= 1.0 - mid * 0.35 * (1.0 - smoothstep(0.0, 0.04, cr));
    // chips: small light specks, gone by 12 m
    float fine = smoothstep(12.0, 4.0, dist);
    diffuseColor.rgb *= 1.0 + fine * 0.18 * step(0.86, rockNoise(vRockW * 9.0));
  }`)
      .replace('#include <opaque_fragment>', `{
    // the caustics on its top, as on the sand
    float up = smoothstep(0.4, 0.8, normalize(cross(dFdx(vRockW), dFdy(vRockW))).y);
    vec2 p = vRockW.xz * 0.42;
    vec2 q = p + vec2(sin(uTime * 0.31 + p.y * 1.3), cos(uTime * 0.27 + p.x * 1.1)) * 0.55;
    float a = sin(q.x * 2.1 + uTime * 0.45) + sin(q.y * 2.3 - uTime * 0.38) + sin((q.x + q.y) * 1.6 + uTime * 0.29);
    float c = pow(clamp(1.0 - abs(a) * 0.9, 0.0, 1.0), 5.0);
    if (uTier > 0.5) outgoingLight = mix(outgoingLight, vec3(0.31, 0.84, 0.82) * 1.2, c * uCaustic * up);
  }
  ${MUTE_GLSL}
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'sea-rock|detail|caustics';
  return m;
}

/** What a part of a laminaria lets through (`thin.w`): nothing (the stem), the light (a leaf), as a bead (a float). */
export const THIN = { stem: 0, leaf: 1, bead: 2 } as const;

/** `g` marked for litThrough: its kind, and for a float the way out of its middle `mid` at each vertex. */
function thin(g: THREE.BufferGeometry, kind: number, mid?: THREE.Vector3): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute, a = new Float32Array(pos.count * 4), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (mid) v.fromBufferAttribute(pos, i).sub(mid).normalize();
    a.set([v.x, v.y, v.z, kind], i * 4);
  }
  g.setAttribute('thin', new THREE.BufferAttribute(a, 4));
  return g;
}

/**
 * A laminaria, `h` m tall: a thin stem in segments (so it sways), its long leaves along it on alternate sides, each
 * with a golden float at its foot; its colours from its vertices. About 1 m wide at its leaves.
 */
export function laminariaGeometry(h = 7, seed = 3): THREE.BufferGeometry {
  const rnd = mulberry32(seed), parts: THREE.BufferGeometry[] = [];
  parts.push(thin(painted(new THREE.CylinderGeometry(0.03, 0.05, h, 4, 10).translate(0, h / 2, 0), '#5e8f4f'), THIN.stem));
  const GREENS = ['#6fae5c', '#5c9e54', '#86bb62', '#7aa94f'];
  for (let y = 0.9, i = 0; y < h - 0.3; y += 0.5 + rnd() * 0.2, i++) {
    const turn = i * 2.4 + rnd() * 0.5, len = 0.55 + (1 - y / h) * 0.35;
    // a leaf: long and narrow, out and drooping, a little twisted
    const leaf = new THREE.PlaneGeometry(0.26, len, 1, 3).translate(0, len / 2, 0).rotateZ(-1.0 - rnd() * 0.3).rotateX(0.2).rotateY(turn).translate(0, y, 0);
    parts.push(thin(painted(leaf, GREENS[i % GREENS.length]), THIN.leaf));
    const mid = new THREE.Vector3(Math.cos(turn) * 0.06, y, -Math.sin(turn) * 0.06);
    parts.push(thin(painted(new THREE.SphereGeometry(0.065, 5, 3).translate(mid.x, mid.y, mid.z), '#e0c050'), THIN.bead, mid));
  }
  return merged(parts);
}

/**
 * Light through the laminaria (the customer's «что может быть полезным», 2026-12-13): a leaf seen from the side turned
 * from the sun glows yellow-green with what passes through it, and a float is a bead of amber lit through its far wall,
 * dark at its rim. In the material's own shader - no draw call more; it takes the sun's colour, so it sinks with the
 * evening. After the way of spite/codevember-2026, day 17 (MIT, CREDITS.md).
 */
export function litThrough(m: THREE.MeshStandardMaterial): void {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, renderer) => {
    before.call(m, sh, renderer);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 thin;\nvarying float vThin;\nvarying vec3 vBeadN;')
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
  vThin = thin.w;
  #ifdef USE_INSTANCING
    vBeadN = normalMatrix * (mat3(instanceMatrix) * thin.xyz);
  #else
    vBeadN = normalMatrix * thin.xyz;
  #endif`);
    sh.fragmentShader = 'varying float vThin;\nvarying vec3 vBeadN;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  if (vThin > 0.5) {
    vec3 thL = directionalLights[0].direction, thSun = directionalLights[0].color, thV = normalize(vViewPosition);
    // more of it forward, looking toward the sun (Henyey-Greenstein, g = 0.55)
    float thPhase = 0.0555 / pow(1.3025 - 1.1 * max(dot(-thV, thL), 0.0), 1.5);
    if (vThin < 1.5) {
      float back = clamp((0.35 - dot(normal, thL)) / 1.0, 0.0, 1.0);
      // blue goes first, then green; a longer way through a leaf seen aslant, so its edges go deeper
      vec3 tau = exp(-vec3(1.0, 0.3, 2.4) * (0.45 + 0.45 / max(abs(dot(normal, thV)), 0.25)));
      reflectedLight.directDiffuse += tau * thSun * back * (0.16 + thPhase);
    } else {
      vec3 n = normalize(vBeadN);
      float nv = max(dot(n, thV), 0.12);
      vec3 tau = exp(-vec3(0.25, 0.55, 2.6) * 0.35 * (1.0 + 1.0 / nv));
      float glint = pow(max(dot(reflect(-thV, n), thL), 0.0), 40.0);
      reflectedLight.directDiffuse *= 0.35;
      reflectedLight.indirectDiffuse *= 0.45 + 0.4 * nv;
      reflectedLight.directDiffuse += tau * thSun * (0.22 + thPhase) + thSun * glint * 0.35;
    }
  }
  #endif`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}|through`;
}

/** The groves of laminaria: their middles and radii (m), away from the ways, the zones, the ship and the wayside's places. */
export interface Grove { x: number; z: number; r: number }

/**
 * The far ridges (the customer's «даль»): a ring of big faceted cliffs and stacks past the rim, where nobody swims, that
 * the water's haze turns into soft blue silhouettes - the sea goes on beyond the edge. 1 m round, wider than deep; the
 * places scale them to 6-16 m.
 */
export function farRidgeGeometry(seed = 9): THREE.BufferGeometry {
  const rnd = mulberry32(seed), g = new THREE.IcosahedronGeometry(1, 1), pos = g.getAttribute('position') as THREE.BufferAttribute, seen = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let f = seen.get(k);
    if (f === undefined) { f = 0.75 + rnd() * 0.5; seen.set(k, f); }
    // a cliff: its top narrower, its foot wide and sunk in the sand
    const y = pos.getY(i), narrow = 1 - Math.max(0, y) * 0.35;
    pos.setXYZ(i, pos.getX(i) * f * 1.6 * narrow, y * f + 0.55, pos.getZ(i) * f * narrow);
  }
  const p = g.index ? g.toNonIndexed() : g;
  p.deleteAttribute('uv'); p.computeVertexNormals();
  return p;
}
/** How many far cliffs ring the sea; how far past the edge (m) they begin and how deep their band is. */
export const FAR_RIDGES = 34, FAR_FROM = 16, FAR_BAND = 10;
/** The far cliffs' places round a sea of half-size `half`: deterministic, every third a tall stack. */
export function farRidges(half: number, seed = 21): { x: number; z: number; w: number; h: number; rot: number }[] {
  const rnd = mulberry32(seed);
  return Array.from({ length: FAR_RIDGES }, (_, i) => {
    const a = (i / FAR_RIDGES) * Math.PI * 2 + rnd() * 0.12, r = half + FAR_FROM + rnd() * FAR_BAND, stack = i % 3 === 0;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, w: stack ? 3 + rnd() * 2 : 7 + rnd() * 6, h: stack ? 11 + rnd() * 5 : 5 + rnd() * 5, rot: a + Math.PI / 2 };
  });
}
