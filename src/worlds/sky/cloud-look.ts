/**
 * How the clouds of the islands look in every season (the audit of 2026-12-23 and the lead's word after it): the decks and
 * rails of the bridges came over the bloom's threshold (src/core/renderer.ts, 0.9) - a bridge and the heroine on it were
 * washed out; the big puffs on the sea of clouds read as grey stones by day and brown boulders in the evening. The
 * light of the decks bends under the threshold at any hour, a little warm by day; the puffs are smooth, with a light top
 * and a shade below, cream and pink in the evening. No triangle and no draw call more.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { uDusk, uNight } from '../../game/daytime';

type Rgb = readonly [number, number, number];
/** No channel of a cloud's light comes over `top`, linear; it bends to it from `from`. */
export const CLOUD_KNEE = { from: 0.76, top: 0.86 } as const;
/** The tint of the decks by day: warm, so that a bridge reads as a cloud against the blue haze. */
export const DECK_TINT: Rgb = [1, 0.9, 0.75];
/** The puffs' colours, linear, of their tops and their undersides, by day and in the evening, and how far they take them. */
export const PUFF_SOFT = {
  day: { top: [0.86, 0.86, 0.86], shade: [0.34, 0.44, 0.68] },
  evening: { top: [0.86, 0.62, 0.53], shade: [0.38, 0.24, 0.36] },
  share: 0.85,
  /** How far up a face looks where it is all shade and all top: a puff is flat and seen from above. */
  from: 0.5, to: 0.98,
} as const;

/** The same sums as the shaders below, for the tests. */
export function bend(rgb: Rgb): [number, number, number] {
  const max = Math.max(...rgb), span = CLOUD_KNEE.top - CLOUD_KNEE.from;
  const k = max > CLOUD_KNEE.from ? (CLOUD_KNEE.from + span * (1 - Math.exp(-(max - CLOUD_KNEE.from) / span))) / max : 1;
  return [rgb[0] * k, rgb[1] * k, rgb[2] * k];
}
export function deckColour(lit: Rgb, dusk: number, night: number): [number, number, number] {
  const day = (1 - dusk) * (1 - night);
  return bend([0, 1, 2].map((i) => lit[i] * (1 + (DECK_TINT[i] - 1) * day)) as [number, number, number]);
}
export function puffColour(lit: Rgb, up: number, dusk: number, night: number): [number, number, number] {
  const { day, evening, share, from, to } = PUFF_SOFT;
  const t = Math.min(1, Math.max(0, (up - from) / (to - from))), k = t * t * (3 - 2 * t);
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
const DECK = `  gl_FragColor.rgb *= mix(vec3(1.0), ${vec(DECK_TINT)}, (1.0 - uCloudDusk) * (1.0 - uCloudNight));
${BEND}`;
const PUFF = `  {
    float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
    float k = smoothstep(${f(PUFF_SOFT.from)}, ${f(PUFF_SOFT.to)}, up);
    vec3 top = mix(${vec(PUFF_SOFT.day.top)}, ${vec(PUFF_SOFT.evening.top)}, uCloudDusk);
    vec3 shade = mix(${vec(PUFF_SOFT.day.shade)}, ${vec(PUFF_SOFT.evening.shade)}, uCloudDusk);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(shade, top, k), ${f(PUFF_SOFT.share)} * (1.0 - uCloudNight));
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
export function puffMaterial(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const m = patched(base, 'sky-cloud-puff', PUFF);
  m.flatShading = false;
  return m;
}
/** One normal a corner: the same triangles, round in the light. */
export function smoothed(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
  const out = mergeVertices(geo);
  out.computeVertexNormals();
  geo.dispose();
  return out;
}
