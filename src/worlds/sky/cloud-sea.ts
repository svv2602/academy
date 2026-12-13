/**
 * The sea of clouds far under the islands (./scenery.ts `cloud-sea`): stepped crests, slow bands of shade drifting over
 * them, and glints on the way to the sun. The idea of `cloudSeaMat` of star-cat-skatepark (src/world/skyOcean.js, MIT,
 * CREDITS.md), written anew over the floor's own unlit material: its colour stays the base every part of the pattern is
 * a share of, so the magic's sunset gold (./magic.ts SEA_GOLD), the haze of the scene and the time of day reach the sea as
 * before. One opaque material, no draw of its own; under the bloom's threshold (src/core/renderer.ts, 0.9) at every
 * step - lit white the floor once filled the view with its glow. The haze would take nearly all of it: a share is laid
 * again over the haze (SEA_HAZE), the glints after it. On the lowest tier (uTier 0) the glints are left out.
 */
import * as THREE from 'three';
import { uTier, uTime } from '../../core/materials';
import { uNight } from '../../game/daytime';

/** The brightest any channel of the sea may come to, linear: under the bloom's threshold (0.9) with a margin. */
export const SEA_TOP = 0.86;
/** The shares of the floor's colour: the troughs, the shade's bands, the crests (the crests lighter, held under SEA_TOP). */
export const SEA_SHARES = { trough: [0.8, 0.85, 0.95], shade: [0.7, 0.76, 0.9], crest: 1.12 } as const;
/**
 * How much of the pattern the haze leaves: the sea lies 22 m under her, mostly deep in the haze of the scene, which took
 * nearly all of it (pictures of 2026-12-13: a few levels of the 255) - this share of it is laid again over the haze, by
 * how much haze is there.
 */
export const SEA_HAZE = 0.6;
/** Where the islands' sun stands from her (./index.ts `sunOffset`): the sea's glints lie on the way to it. */
export const SUN_OFFSET = { x: -20, y: 34, z: 16 } as const;
/** How much light the glints add, over the haze: the way to the sun, the sparkles on it. */
export const SEA_GLINT = { way: 0.08, sparkle: 0.16 } as const;

/** Marks a material as the sea's: the key the program cache keeps it apart by. */
export const SEA_KEY = 'sky-cloud-sea';

/** The unlit floor of the sea with its pattern; `sun` - where the sun stands over the islands (its x and z are read). */
export function cloudSeaMaterial(color: THREE.ColorRepresentation, sun: { x: number; z: number } = SUN_OFFSET): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color });
  const way = new THREE.Vector2(sun.x, sun.z).normalize();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime; sh.uniforms.uTier = uTier; sh.uniforms.uNight = uNight;
    sh.uniforms.uSeaSun = { value: way };
    sh.vertexShader = 'varying vec3 vSeaW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vSeaW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const v3 = (a: readonly number[]) => `vec3(${a.map((x) => x.toFixed(3)).join(', ')})`;
    sh.fragmentShader = 'uniform float uTime;\nuniform float uTier;\nuniform float uNight;\nuniform vec2 uSeaSun;\nvarying vec3 vSeaW;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 seaK, seaGlint = vec3(0.0);
  {
    vec2 p = vSeaW.xz;
    float t = uTime;
    // the crests: three slow waves, stepped into troughs, a middle and crisp crests
    float raw = sin(p.x * 0.07 + t * 0.24) * cos(p.y * 0.058 - t * 0.18) * 0.54
              + sin((p.x - p.y) * 0.1 - t * 0.30) * 0.30
              + cos(p.x * 0.17 + p.y * 0.117 + t * 0.42) * 0.16;
    float mid = smoothstep(-0.18, 0.02, raw), crest = smoothstep(0.32, 0.46, raw);
    // the bands of shade drifting over the sea
    float sweep = sin(p.x * 0.035 - p.y * 0.042 + t * 0.15 + 0.45 * sin(p.y * 0.058 + t * 0.10));
    float shade = smoothstep(0.22, 0.58, sweep);
    seaK = mix(${v3(SEA_SHARES.trough)}, vec3(1.0), mid);
    seaK = mix(seaK, ${v3(SEA_SHARES.shade)}, shade * (1.0 - crest) * 0.55);
    seaK = mix(seaK, vec3(${SEA_SHARES.crest.toFixed(3)}), crest * 0.88);
    diffuseColor.rgb = min(diffuseColor.rgb * seaK, vec3(${SEA_TOP.toFixed(3)}));
    // the glints on the way to the sun: the side she looks to the sun from, away from under her feet; dim at night
    if (uTier > 0.5) {
      vec2 d = p - cameraPosition.xz;
      float far = smoothstep(10.0, 45.0, length(d));
      float to = max(dot(normalize(d + vec2(0.0001)), uSeaSun), 0.0);
      float lit = (1.0 - 0.7 * uNight) * far;
      seaGlint = vec3(0.95, 0.86, 0.62) * pow(to, 11.0) * ${SEA_GLINT.way.toFixed(3)} * lit;
      float ripple = sin(p.x * 0.6 + p.y * 0.43 + t * 1.9) * cos(p.x * 0.48 - p.y * 0.69 - t * 1.5);
      seaGlint += vec3(1.0, 0.96, 0.78) * smoothstep(0.91, 0.992, ripple) * pow(to, 5.0) * ${SEA_GLINT.sparkle.toFixed(3)} * lit;
    }
  }`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
  {
    float haze = 0.0;
    #ifdef USE_FOG
      haze = fogFactor;
    #endif
    gl_FragColor.rgb = min(gl_FragColor.rgb * mix(vec3(1.0), seaK, ${SEA_HAZE.toFixed(3)} * haze) + seaGlint, vec3(${SEA_TOP.toFixed(3)}));
  }`);
  };
  m.customProgramCacheKey = () => SEA_KEY;
  m.userData.cloudSea = true;
  return m;
}
