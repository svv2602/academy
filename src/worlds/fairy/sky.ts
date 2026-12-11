import * as THREE from 'three';
import { uTime } from '../../core/materials';
import { SKY, clouds, motes, skyDome, type MotesLook } from '../../game/meadow/meadow';
import { RING_LIFE, RING_SPEED, RIPPLES, SHORE_R, pondRipples } from './pond';
import { POND, WATER_Y, height } from './terrain';
import { isWinter } from '../../game/season';

/**
 * The sky, the haze and the light of the kingdom with no magic back (as it always looked before the crystal was whole)
 * and with all of it (./magic.ts, WORLD-09): warmer and brighter, never darker than without.
 */
export const SKY_LOOK = {
  fog: ['#d9ecf7', '#f9e0f0'], fogNear: 70, fogFar: [130, 140], hemi: [1.25, 1.55], sun: [2.6, 3.0],
} as const;

/** The radius of the sky's sphere, m. Its colours go by direction alone: smaller and moved, it looks the same. */
export const SKY_RADIUS = 400;

/**
 * How far the camera sees in the valley (WORLD-10): a little past the end of the haze, so what is cut is already of
 * the haze's colour, and the sky below the horizon is of that colour too - the cut is never seen. Before, the camera
 * reached 600 m and the haze ended at 300-380 m, past the hill round the valley (some 75-90 m): the far hills stood
 * green to the top of the frame.
 */
export const VALLEY_FAR = 160;

/** The sky (its shader's `uGlow` is the magic of the world), the haze and the two lights (../../game/meadow/meadow.ts). */
export const buildSky = (scene: THREE.Scene) => skyDome(scene, SKY_LOOK, SKY_RADIUS);

/**
 * The pond's water (and since 2026-12-07 its life, ./pond.ts): its colour by its depth - see-through by the shore, where
 * the bed shows with its pebbles and the sun's light, deep blue in the middle (the depth from the bowl of ./terrain.ts);
 * the sky and the line of the valley's trees mirrored in it at a slant (the reflected ray's colour from the sky's own
 * gradient and a band of tree tops round the horizon - no picture of the scene drawn twice); the rings of ./pond.ts
 * running over it, lighter on their crests and bending the mirror; the old sparkles and the foam at its edge.
 */
export function buildWater(scene: THREE.Scene) {
  const sky = (c: readonly number[]) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    defines: isWinter() ? { ICE: '' } : {},
    uniforms: { uTime, uRings: pondRipples },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uTime; uniform vec4 uRings[${RIPPLES}]; varying vec2 vP; varying vec3 vW;
      const vec2 C = vec2(${POND.x.toFixed(2)}, ${POND.z.toFixed(2)});
      const float SHORE = ${SHORE_R.toFixed(2)};
      float wave(float d, float front) { float e = d - front; return exp(-e * e * 6.0) * sin(e * 12.0); }
      // the rings' height at p (./pond.ts ringHeight: the same sum)
      float rings(vec2 p) {
        float h = 0.0;
        for (int i = 0; i < ${RIPPLES}; i++) {
          vec4 r = uRings[i];
          float age = uTime - r.z;
          if (r.w <= 0.0 || age < 0.0 || age > ${RING_LIFE.toFixed(1)}) continue;
          float front = age * ${RING_SPEED.toFixed(2)}, fade = r.w * (1.0 - age / ${RING_LIFE.toFixed(1)});
          h += wave(distance(p, r.xy), front) * fade;
          vec2 s = r.xy - C; float sr = max(length(s), 0.001);
          if (front > SHORE - sr) h += wave(distance(p, C + s * ((2.0 * SHORE - sr) / sr)), front) * fade * 0.5;
        }
        return h;
      }
      void main(){
        float dp = length(vP), r = dp / ${(POND.r + 1).toFixed(1)};
        float w1 = sin(vP.x * 1.3 + uTime * 0.9) * sin(vP.y * 1.1 - uTime * 0.7);
        float w2 = sin((vP.x + vP.y) * 2.3 + uTime * 1.6);
        // the rings: their height, and its slope bending the surface
        float h = rings(vW.xz);
        vec2 e = vec2(0.06, 0.0);
        vec2 slope = vec2(rings(vW.xz + e.xy) - h, rings(vW.xz + e.yx) - h) / 0.06;
        vec3 n = normalize(vec3(-slope.x * 0.08 + w1 * 0.02, 1.0, -slope.y * 0.08 + w2 * 0.015));
        // the depth of the bowl under this point (./terrain.ts: the pond's bed, 1.9 m down in the middle)
        float depth = max(0.0, 1.9 * (1.0 - smoothstep(${(POND.r - 4.5).toFixed(2)}, ${(POND.r + 0.6).toFixed(2)}, dp)) - 0.38);
        float deepK = smoothstep(0.0, 1.4, depth);
        vec3 deep = vec3(0.10, 0.44, 0.70), shallow = vec3(0.42, 0.84, 0.86);
        vec3 c = mix(shallow, deep, deepK) + w1 * 0.03;
        // the mirror: the reflected ray's sky, and the valley's tree tops round its horizon
        vec3 v = normalize(cameraPosition - vW), R = reflect(-v, n);
        float el = max(R.y, 0.0);
        vec3 skyC = mix(${sky(SKY.horizon[0])}, ${sky(SKY.mid[0])}, smoothstep(0.0, 0.35, el));
        skyC = mix(skyC, ${sky(SKY.top[0])}, smoothstep(0.35, 0.9, el));
        float ang = atan(R.z, R.x);
        float tops = 0.24 + 0.08 * sin(ang * 9.0 + 1.3) + 0.05 * sin(ang * 23.0 + 0.4) + 0.025 * sin(ang * 51.0);
        vec3 mirror = mix(mix(vec3(0.03, 0.11, 0.04), vec3(0.09, 0.24, 0.08), smoothstep(0.0, tops, el)), skyC, smoothstep(tops - 0.02, tops + 0.02, el));
        float fres = 0.06 + 0.94 * pow(1.0 - max(v.y, 0.0), 3.0);
        c = mix(c, mirror, clamp(fres * 0.85, 0.0, 0.85));
        // the rings' crests catch the light; the old sparkles
        c += max(h, 0.0) * 0.28;
        c += smoothstep(0.93, 1.0, w1 * 0.5 + w2 * 0.5) * 0.5;
        float foam = smoothstep(0.86, 0.97, r + w2 * 0.015 + h * 0.02);
        c = mix(c, vec3(1.0), foam * 0.6);
        // see-through where shallow (the bed and its pebbles show), the mirror and the foam opaque
        float a = mix(0.12, 0.82, deepK * deepK);
        a = max(a, fres * 0.8);
        a = max(a, foam * 0.7);
        a = clamp(a + abs(h) * 0.15, 0.0, 0.95);
        #ifdef ICE
          // the winter (WORLD-31 step 1): the pond under clear blue ice - no waves, a few white cracks and frost, the
          // snow lying thicker towards the shore; the rings of a tap only glint on it; the fish still seen in the deep
          float k1 = abs(sin(vP.x * 0.9 + sin(vP.y * 0.7) * 1.8)), k2 = abs(sin(vP.y * 1.1 - sin(vP.x * 0.6) * 2.1 + 1.7));
          float crack = (1.0 - smoothstep(0.0, 0.05, k1)) * step(0.5, sin(vP.y * 0.4 + 1.0)) + (1.0 - smoothstep(0.0, 0.04, k2)) * step(0.4, sin(vP.x * 0.5));
          float frost = smoothstep(0.55, 0.95, r + sin(vP.x * 2.1) * sin(vP.y * 1.7) * 0.06);
          vec3 ice = mix(vec3(0.62, 0.82, 0.92), vec3(0.30, 0.58, 0.78), deepK);
          c = mix(ice, mirror, clamp(fres * 0.45, 0.0, 0.45)) + max(h, 0.0) * 0.12;
          c = mix(c, vec3(0.93, 0.96, 1.0), clamp(crack * 0.55 + frost * 0.85, 0.0, 1.0));
          a = clamp(mix(0.55, 0.88, deepK) + frost * 0.3 + fres * 0.2, 0.0, 0.97);
        #endif
        gl_FragColor = vec4(c, a);
      }`,
  });
  mat.name = 'pond-water';
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 1, 48), mat);
  water.name = 'pond-water';
  water.rotation.x = -Math.PI / 2;
  water.position.set(POND.x, WATER_Y, POND.z);
  water.renderOrder = 1;
  scene.add(water);
}

/** Rainbow over the pond: hidden until the crystal is found, then fades in. */
export function buildRainbow(scene: THREE.Scene) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uAlpha: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uAlpha;
      vec3 band(float t){
        vec3 c = vec3(1.0, 0.35, 0.4);
        c = mix(c, vec3(1.0, 0.65, 0.3), smoothstep(0.12, 0.22, t));
        c = mix(c, vec3(1.0, 0.93, 0.4), smoothstep(0.28, 0.38, t));
        c = mix(c, vec3(0.45, 0.88, 0.5), smoothstep(0.44, 0.54, t));
        c = mix(c, vec3(0.4, 0.7, 1.0), smoothstep(0.6, 0.7, t));
        c = mix(c, vec3(0.66, 0.5, 0.96), smoothstep(0.78, 0.88, t));
        return c;
      }
      void main(){
        float edge = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(band(vUv.y), edge * ends * 0.62 * uAlpha);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(30, 36, 64, 1, 0, Math.PI), mat);
  // RingGeometry uvs are planar; remap to (angle, radius) so the bands follow the arc.
  const uv = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute, pos = mesh.geometry.getAttribute('position');
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    uv.setXY(i, Math.atan2(y, x) / Math.PI, (Math.hypot(x, y) - 30) / 6);
  }
  mesh.position.set(POND.x + 6, height(POND.x, POND.z - 30) - 4, POND.z - 34);
  mesh.rotation.y = -0.25;
  mesh.renderOrder = 2;
  scene.add(mesh);
  return mat.uniforms.uAlpha;
}

/** How many more motes, for every one of before, the magic of the world (./magic.ts) lights. */
export const MAGIC_MOTES = 0.7;

/**
 * Floating motes of light that always surround the player (../../game/meadow/meadow.ts): `count` of them with no magic, the
 * buffer MAGIC_MOTES times more after them, drawn as the magic comes back.
 */
export const buildMotes = (scene: THREE.Scene, count: number) => motes(scene, count, MAGIC_MOTES, isWinter() ? SNOWFALL : {});

/** The motes in the winter (WORLD-31 step 1): soft snowflakes falling slowly round her, no fireflies at night. */
export const SNOWFALL: MotesLook = { color: [1, 1, 1], size: [0.07, 0.07], height: [0, 9], night: 0, fall: 0.7 };

/** Drifting clouds; returns an updater (../../game/meadow/meadow.ts). */
export const buildClouds = clouds;
