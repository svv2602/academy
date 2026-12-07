import * as THREE from 'three';
import { PAINT_FRAGMENT_HEAD, PAINT_VERTEX, WOOD_FRAGMENT } from './paint';

/**
 * The look of the hold (the customer's «оба», 2026-12-07 ≈21:45, of the ship drawn in more detail): the room's own
 * material - the painted one of the sea with its wood (./paint.ts: colours and glow from the vertices, WOOD), and over it:
 * - the warm light of the lantern and of the candle on the captain's table round them, and the light of the sea through
 *   the portholes: a faint ripple of caustics running over the floor before them.
 * The room is one mesh drawn only with her in it: this material adds no draw call (its own program, as the castle's).
 */

export interface HoldLook {
  readonly material: THREE.MeshStandardMaterial;
  /** Each frame: the game's time, for the ripple of the sea's light. */
  tick(time: number): void;
}

/**
 * `lamp` - the lantern's glass, `candle` - the flame on the table, `sea` - the middle of the back wall's portholes (the
 * light of the sea comes in there), all in the world; `back` - the z of the back wall.
 */
export function holdLook(o: { lamp: THREE.Vector3; candle: THREE.Vector3; sea: THREE.Vector3; back: number }): HoldLook {
  const time = { value: 0 };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  m.name = 'sea-hold';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.uniforms.uLamp = { value: o.lamp };
    sh.uniforms.uCandle = { value: o.candle };
    sh.uniforms.uSea = { value: o.sea };
    sh.uniforms.uBack = { value: o.back };
    sh.vertexShader = PAINT_VERTEX(sh.vertexShader);
    sh.fragmentShader = PAINT_FRAGMENT_HEAD + 'uniform float uTime;\nuniform vec3 uLamp;\nuniform vec3 uCandle;\nuniform vec3 uSea;\nuniform float uBack;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${WOOD_FRAGMENT}
  // the warm light round the lantern and the candle
  float dl = distance(vWPos, uLamp), dc = distance(vWPos, uCandle);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.3) * (0.55 * exp(-dl * dl / 3.2) + 0.45 * exp(-dc * dc / 0.9));
  // the sea's light through the portholes: faint caustics running over the floor before them (and the sand beyond the
  // glass) - on a face looking up only (its normal toward the eye: the ceiling, seen from under it, looks down)
  float floorish = smoothstep(0.6, 0.9, normalize(cross(dFdx(vWPos), dFdy(vWPos))).y);
  float near = exp(-pow(distance(vWPos.xz, uSea.xz + vec2(0.0, 1.6)), 2.0) / 3.5) * floorish;
  vec2 q = vWPos.xz * 3.4;
  float c = sin(q.x * 1.7 + uTime * 1.1) + sin(q.y * 2.1 - uTime * 0.9) + sin((q.x + q.y) * 1.3 + uTime * 1.4) + sin((q.x - q.y) * 2.4 - uTime * 0.6);
  c = pow(max(0.0, 1.0 - abs(c) * 0.5), 12.0);
  totalEmissiveRadiance += vec3(0.35, 0.85, 0.95) * c * near * 0.16;`);
  };
  m.customProgramCacheKey = () => 'sea-hold|wood|lights|caustics';
  return { material: m, tick: (t) => { time.value = t; } };
}
