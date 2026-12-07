import * as THREE from 'three';

/**
 * The look of the hold (the customer's «оба», 2026-12-07 ≈21:45, of the ship drawn in more detail): the room's own
 * material - the painted one of the sea (./paint.ts: colours and glow from the vertices), and over it:
 * - wood: the faces painted with a glow below zero are planks (WOOD): their seams, each plank a tone of its own, a grain
 *   along it - drawn by the shader from the place, so the planks cost no triangles;
 * - the warm light of the lantern and of the candle on the captain's table round them (LIGHTS), and the light of the sea
 *   through the portholes: a ripple of caustics running over the floor and the back wall by them.
 * The room is one mesh drawn only with her in it: this material adds no draw call (its own program, as the castle's).
 */

/** The codes of wood in a painted part's glow: planks lying along the room (floor, ceiling), standing walls' planks across, beams and posts. */
export const WOOD = { floor: -1, wall: -2, beam: -3 } as const;
/** m: the planks' widths - the floor's (along x), the walls' (up y). */
export const PLANK = { floor: 0.55, wall: 0.32 } as const;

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
    sh.vertexShader = 'attribute float glow;\nvarying float vGlow;\nvarying vec3 vWPos;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vGlow = glow;\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `uniform float uTime;\nuniform vec3 uLamp;\nuniform vec3 uCandle;\nuniform vec3 uSea;\nuniform float uBack;\nvarying float vGlow;\nvarying vec3 vWPos;
float holdHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  // wood: the plank's place across (its seams) and along (its grain), by the code in the glow
  if (vGlow < -0.5) {
    float code = floor(-vGlow + 0.5);
    float across = code < 1.5 ? vWPos.x / ${PLANK.floor.toFixed(2)} : code < 2.5 ? vWPos.y / ${PLANK.wall.toFixed(2)} : 0.0;
    float along = code < 1.5 ? vWPos.z : code < 2.5 ? vWPos.x + vWPos.z : vWPos.y + vWPos.x * 0.7 + vWPos.z * 0.7;
    float id = floor(across), f = fract(across);
    float seam = code < 2.5 ? smoothstep(0.0, 0.05, f) * smoothstep(1.0, 0.95, f) : 1.0;
    // a floor plank's ends: a seam across it every 3.2 m, staggered plank by plank (the walls' planks run whole)
    float ends = code < 1.5 ? 1.0 - (1.0 - smoothstep(0.0, 0.01, abs(fract(along / 3.2 + holdHash(id)) - 0.5) - 0.49)) : 1.0;
    // a soft grain along the plank: long waves, a plank's own
    float grain = 0.5 + 0.5 * sin(along * 3.2 + sin(along * 0.9 + id * 5.3) * 1.6 + id * 3.1);
    float tone = 0.84 + 0.26 * holdHash(id + code * 17.0);
    diffuseColor.rgb *= mix(0.5, 1.0, seam * ends) * tone * (0.92 + 0.1 * grain);
  }
  totalEmissiveRadiance += diffuseColor.rgb * max(vGlow, 0.0);
  // the warm light round the lantern and the candle
  float dl = distance(vWPos, uLamp), dc = distance(vWPos, uCandle);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.3) * (0.55 * exp(-dl * dl / 3.2) + 0.45 * exp(-dc * dc / 0.9));
  // the sea's light through the portholes: caustics running over the floor and the back wall near them
  // on the floor only (and the sand beyond the glass), a patch before the portholes, faint
  // a face looking up (its normal toward the eye: the ceiling, seen from under it, looks down)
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
