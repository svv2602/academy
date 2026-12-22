/**
 * The shadows of clouds on the ground (the customer's «ок» of 2026-12-07 ≈23:48, the lead's plan of 2026-12-08): big soft
 * patches drift over the ground of a world with the wind, darkening only the sun's direct light on it - the light of the
 * sky stays, so a patch reads as a shadow, not as dirt. The ground's own shader, put into its material: no draw call, no
 * triangle, no texture.
 *
 * - every world with ground under the sky: the first world, the forest, the Sweet Land, the sky's islands, the hub and
 *   «Моя галявина»; not the sea (no sun under the water - its caustics are there), not trees, grass or houses (a later
 *   step, after the phone's measure);
 * - off on q0 (`uTier`); in the evening weaker, none at night (`uDusk`, `uNight` of ./daytime.ts: ×(1 − 0.6·dusk)·(1 − night));
 * - the patches move with the game's time (`uTime`): `__game.still` stops them, the walkthrough's pictures stay still.
 *
 * `cloudShade(m, look)` chains into the material's own onBeforeCompile (the first world's pond light stays) and gives it a
 * cache key of its own. The lever `__game.cloudShade` (src/game/debug.ts): on, off, the strength of all, the state.
 */
import type * as THREE from 'three';
import { uTier, uTime } from '../core/materials';
import { HASH_GLSL } from '../core/shader-hash';
import { uDusk, uNight } from './daytime';
import { SNOW_FILL_GLSL, uSnow, uSnowFill } from './season';

/** A world's patches: the share of the direct light a patch takes at its darkest, its size (m), the wind (m/s, x and z). */
export interface CloudShadeLook { strength?: number; size?: number; wind?: readonly [number, number] }

/** The first world's patches - the default of every world. */
/** 20 % of the sun's light at the darkest of a patch, the patches some 15-30 m (the customer left the choice, the lead chose 20 %, 2026-12-08). */
export const CLOUD_SHADE = { strength: 0.2, size: 14, wind: [0.8, 0.5] as const };

/** All the patches on or off (the lever: a picture with and without them, the measure on the phone). */
export const uCloudOn = { value: 1 };

/** The uniforms of each material given the patches (the lever sets their strength all at once). */
const all: { k: { value: number }; look: number }[] = [];

export const cloudShadeState = {
  get on() { return uCloudOn.value > 0.5; },
  set on(v: boolean) { uCloudOn.value = v ? 1 : 0; },
  /** The materials with the patches. */
  get count() { return all.length; },
  /** Every material's strength set to `k` (null - each back to its world's own). */
  strength(k: number | null) { for (const u of all) u.k.value = k ?? u.look; },
};

/** The patch of the shadow at a point: two layers of value noise, a soft edge (0 - sun, 1 - the darkest of a patch). */
const NOISE = `${HASH_GLSL}
// the corners of the lattice: the integer hash (src/core/shader-hash.ts), the same on every GPU
float cloudHash(vec2 p) { return pcg12(p); }
float cloudNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), u.x), mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`;

/** The anchor the patches go after: the direct and the indirect light of the ground are summed there, not yet added up. */
export const CLOUD_ANCHOR = '#include <lights_fragment_end>';

export function cloudShade<M extends THREE.MeshStandardMaterial>(m: M, look: CloudShadeLook = {}): M {
  const strength = look.strength ?? CLOUD_SHADE.strength, size = look.size ?? CLOUD_SHADE.size;
  const wind = look.wind ?? CLOUD_SHADE.wind;
  const k = { value: strength };
  all.push({ k, look: strength });
  const own = m.onBeforeCompile;
  const ownKey = m.customProgramCacheKey;
  // the key of the material's own code (a world's that has one, else three's default) and the patches'
  const before = ownKey.call(m);
  m.onBeforeCompile = (sh, renderer) => {
    own.call(m, sh, renderer);
    // names of their own: a world's code may declare uTime already (the first world's pond light)
    Object.assign(sh.uniforms, { uSnowOn: uSnow, uSnowFill, uSnowTier: uTier, uCloudTime: uTime, uCloudTier: uTier, uCloudDusk: uDusk, uCloudNight: uNight, uCloudOn, uCloudK: k, uCloudSize: { value: size }, uCloudWind: { value: [wind[0], wind[1]] } });
    sh.vertexShader = 'varying vec3 vCloudW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vCloudW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uCloudTime, uCloudTier, uCloudDusk, uCloudNight, uCloudOn, uCloudK, uCloudSize, uSnowOn;\n' + SNOW_FILL_GLSL + 'uniform vec2 uCloudWind;\nvarying vec3 vCloudW;\n' + NOISE + '\n'
      + sh.fragmentShader.replace(CLOUD_ANCHOR, `${CLOUD_ANCHOR}
  if (uCloudTier > 0.5 && uCloudOn > 0.5) {
    vec2 cp = (vCloudW.xz - uCloudWind * uCloudTime) / uCloudSize;
    float cn = cloudNoise(cp) * 0.65 + cloudNoise(cp * 2.13 + vec2(7.1, 3.7)) * 0.35;
    float ck = uCloudK * smoothstep(0.42, 0.62, cn) * (1.0 - 0.6 * uCloudDusk) * (1.0 - uCloudNight);
    reflectedLight.directDiffuse *= 1.0 - ck;
    reflectedLight.directSpecular *= 1.0 - ck;
  }
  // the winter ground: the evening's orange light takes the blue out of its white, so the snow gets a cold fill of its own
  // by the hour (./season.ts snowByHour) - only where the colour is a snow's white, not the trodden path or the shore
  if (uSnowOn > 0.5) totalEmissiveRadiance += uSnowFill * smoothstep(0.4, 0.7, dot(diffuseColor.rgb, vec3(0.3333)));`)
      .replace('#include <opaque_fragment>', `if (uSnowOn > 0.5) outgoingLight = snowUnderBloom(outgoingLight, smoothstep(0.4, 0.7, dot(diffuseColor.rgb, vec3(0.3333))));
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${before}|cloud-shade`;
  return m;
}
