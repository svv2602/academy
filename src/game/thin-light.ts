/**
 * Light through a thin leaf or petal (the customer's «Живой первый мир», 2026-12-14): seen toward the sun, the side of a
 * leaf turned from it glows with what passes through - its own colour, warmer and yellower. In the material's own shader:
 * no draw call more; it takes the sun's colour, so it sinks with the evening, and it never lifts a surface past the
 * bloom's threshold. After the way of spite/codevember-2026, day 17 (`17/shaders.js`, MIT, CREDITS.md), as the sea's
 * laminaria (src/worlds/sea/sea-look.ts `litThrough`), for a whole material and simpler.
 */
import * as THREE from 'three';

/** The most that comes through, and the brightness (of the brightest channel) it never lifts a surface past. */
export const THIN = { most: 0.3, ceiling: 0.8 };

export const THIN_GLSL = `
  #if NUM_DIR_LIGHTS > 0
  {
    vec3 thL = directionalLights[0].direction, thV = normalize(vViewPosition);
    float thBack = clamp(0.45 - dot(normal, thL), 0.0, 1.0);
    float thFwd = pow(max(dot(-thV, thL), 0.0), 3.0);
    vec3 thHave = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
    float thRoom = clamp((${THIN.ceiling.toFixed(2)} - max(thHave.r, max(thHave.g, thHave.b))) / ${THIN.most.toFixed(2)}, 0.0, 1.0);
    reflectedLight.directDiffuse += min(diffuseColor.rgb * vec3(1.1, 1.05, 0.65) * directionalLights[0].color * thBack * (0.12 + 0.3 * thFwd), vec3(${THIN.most.toFixed(2)})) * thRoom;
  }
  #endif`;

/** Lets the light through `m`, once (what already patches its shader stays). */
export function thinLight(m: THREE.Material): void {
  if (m.userData.thin) return;
  m.userData.thin = true;
  const before = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, renderer) => {
    before.call(m, sh, renderer);
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${THIN_GLSL}`);
  };
  m.customProgramCacheKey = () => `${key.call(m)}|thin`;
}
