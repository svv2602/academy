/**
 * How the clouds of the islands look in every season (the audit of 2026-12-23 and the lead's words after it): the decks of
 * the bridges and the rails came over the bloom's threshold (src/core/renderer.ts, 0.9) - a bridge and the heroine on it
 * were washed out; their light bends under it at any hour, white by day, the shade of a rail a little blue. The big puffs
 * on the sea of clouds, seen from a flight, are heaps of round bumps with a light top and a soft shade below and between
 * them, cream and pink in the evening. No draw call more; a puff has `PUFF_TRIANGLES` at most.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uDusk, uNight } from '../../game/daytime';

type Rgb = readonly [number, number, number];
/** No channel of a cloud's light comes over `top`, linear; it bends to it from `from`. */
export const CLOUD_KNEE = { from: 0.76, top: 0.86 } as const;
/**
 * The decks by day: a white cloud under any sun - `WHITEN` of the way from the colour of the light to a neutral one as
 * light, with a touch of warmth hardly seen.
 */
export const WHITEN = 0.7;
export const DECK_TINT: Rgb = [1, 0.985, 0.955];
/** The shade of a rail by day: a little blue, never beige. */
export const RAIL_SHADE: Rgb = [0.91, 0.965, 1.08];
/** The puffs' colours, linear, of their tops and their undersides, by day and in the evening, and how far they take them. */
export const PUFF_SOFT = {
  day: { top: [0.86, 0.86, 0.86], shade: [0.34, 0.44, 0.68] },
  evening: { top: [0.86, 0.62, 0.53], shade: [0.38, 0.24, 0.36] },
  share: 0.85,
} as const;

/** The same sums as the shaders below, for the tests. */
export function bend(rgb: Rgb): [number, number, number] {
  const max = Math.max(...rgb), span = CLOUD_KNEE.top - CLOUD_KNEE.from;
  const k = max > CLOUD_KNEE.from ? (CLOUD_KNEE.from + span * (1 - Math.exp(-(max - CLOUD_KNEE.from) / span))) / max : 1;
  return [rgb[0] * k, rgb[1] * k, rgb[2] * k];
}
export function deckColour(lit: Rgb, dusk: number, night: number): [number, number, number] {
  const day = (1 - dusk) * (1 - night);
  const most = Math.max(...lit);
  return bend([0, 1, 2].map((i) => lit[i] + (most * DECK_TINT[i] - lit[i]) * WHITEN * day) as [number, number, number]);
}
/** `k`: how light the point of a puff is, 0 (its foot and between its bumps) to 1 (a top): `puffGeometry`. */
export function puffColour(lit: Rgb, k: number, dusk: number, night: number): [number, number, number] {
  const { day, evening, share } = PUFF_SOFT;
  return bend([0, 1, 2].map((i) => {
    const top = day.top[i] + (evening.top[i] - day.top[i]) * dusk, shade = day.shade[i] + (evening.shade[i] - day.shade[i]) * dusk;
    return lit[i] + (shade + (top - shade) * k - lit[i]) * share * (1 - night);
  }) as [number, number, number]);
}

const f = (x: number) => x.toFixed(3);
const vec = (c: Rgb) => `vec3(${c.map(f).join(', ')})`;
const BEND = `  {
    float most = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), span = ${f(CLOUD_KNEE.top - CLOUD_KNEE.from)};
    if (most > ${f(CLOUD_KNEE.from)}) gl_FragColor.rgb *= (${f(CLOUD_KNEE.from)} + span * (1.0 - exp(-(most - ${f(CLOUD_KNEE.from)}) / span))) / most;
  }`;
const DECK = `  {
    float most = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, most * ${vec(DECK_TINT)}, ${f(WHITEN)} * (1.0 - uCloudDusk) * (1.0 - uCloudNight));
  }
${BEND}`;
const PUFF = `  {
    vec3 top = mix(${vec(PUFF_SOFT.day.top)}, ${vec(PUFF_SOFT.evening.top)}, uCloudDusk);
    vec3 shade = mix(${vec(PUFF_SOFT.day.shade)}, ${vec(PUFF_SOFT.evening.shade)}, uCloudDusk);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(shade, top, vPuffLight), ${f(PUFF_SOFT.share)} * (1.0 - uCloudNight));
  }
${BEND}`;
const RAIL = `  {
    float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
    vec3 shade = mix(${vec(RAIL_SHADE)}, vec3(1.0), smoothstep(0.0, 0.85, up));
    gl_FragColor.rgb *= mix(vec3(1.0), shade, (1.0 - uCloudDusk) * (1.0 - uCloudNight));
  }
${BEND}`;

/** A copy of `base` with `code` after its own light, before the haze; a copy of it keeps the patch (./winter-look.ts). */
function patched(base: THREE.MeshStandardMaterial, key: string, code: string): THREE.MeshStandardMaterial {
  const m = base.clone();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCloudDusk = uDusk; sh.uniforms.uCloudNight = uNight;
    sh.fragmentShader = `uniform float uCloudDusk;\nuniform float uCloudNight;\n${sh.fragmentShader}`.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${code}`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
export const deckMaterial = (base: THREE.MeshStandardMaterial) => patched(base, 'sky-cloud-deck', DECK);
export const railMaterial = (base: THREE.MeshStandardMaterial) => patched(base, 'sky-cloud-rail', RAIL);
export function puffMaterial(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const m = patched(base, 'sky-cloud-puff', PUFF), own = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    sh.vertexShader = `attribute float puffLight;\nvarying float vPuffLight;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPuffLight = puffLight;');
    sh.fragmentShader = `varying float vPuffLight;\n${sh.fragmentShader}`;
  };
  m.flatShading = false;
  return m;
}

/**
 * The bumps of a puff: the middle of each, its radius (m at scale 1), its segments round and up. The first is the highest.
 */
const BUMPS: readonly (readonly [x: number, y: number, z: number, r: number, round: number, up: number])[] = [
  [0.1, 0, 0, 1.75, 16, 4], [1.9, -0.1, 0.35, 1.25, 10, 4], [-1.85, -0.15, -0.25, 1.35, 10, 4], [0.75, -0.2, -1.25, 1.05, 10, 4], [-0.6, -0.2, 1.3, 1.15, 10, 4],
];
/** The triangles of one puff: the sea has 60, and a world may take 20 000 more than the flat one's 80 each. */
export const PUFF_TRIANGLES = 410;
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
 * A heap of round bumps, one geometry: each a dome (what lies under the sea is not made), its normals half its own and
 * half the whole heap's so that bumps run into one another, and `puffLight` a corner - light high up, shaded at the foot
 * and where another bump crowds it.
 */
export function puffGeometry(): THREE.BufferGeometry {
  const domes = BUMPS.map(([x, y, z, r, round, up], i) => {
    const geo = new THREE.SphereGeometry(r, round, up, 0, Math.PI * 2, 0, Math.PI * 0.56).translate(x, y, z);
    geo.deleteAttribute('uv');
    const pos = geo.getAttribute('position'), normal = geo.getAttribute('normal'), light = new Float32Array(pos.count);
    const p = new THREE.Vector3(), own = new THREE.Vector3(), heap = new THREE.Vector3();
    for (let v = 0; v < pos.count; v++) {
      p.fromBufferAttribute(pos, v); own.fromBufferAttribute(normal, v);
      heap.set(p.x / 4, p.y + 0.9, p.z / 2.2).normalize();
      own.add(heap).normalize(); normal.setXYZ(v, own.x, own.y, own.z);
      let free = Infinity;
      BUMPS.forEach(([cx, cy, cz, cr], j) => { if (j !== i) free = Math.min(free, Math.hypot(p.x - cx, p.y - cy, p.z - cz) - cr); });
      light[v] = step(-0.25, 1.45, p.y) * (0.6 + 0.4 * step(-0.15, 0.55, free));
    }
    geo.setAttribute('puffLight', new THREE.BufferAttribute(light, 1));
    return geo;
  });
  const out = mergeGeometries(domes)!;
  for (const d of domes) d.dispose();
  return out.scale(1, 0.8, 1);
}
