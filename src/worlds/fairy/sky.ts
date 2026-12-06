import * as THREE from 'three';
import { uTime } from '../../core/materials';
import { clouds, motes, skyDome } from '../../game/meadow/meadow';
import { POND, WATER_Y, height } from './terrain';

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

export function buildWater(scene: THREE.Scene) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float uTime; varying vec2 vP; varying vec3 vW;
      void main(){
        float r = length(vP) / ${(POND.r + 1).toFixed(1)};
        float w1 = sin(vP.x * 1.3 + uTime * 0.9) * sin(vP.y * 1.1 - uTime * 0.7);
        float w2 = sin((vP.x + vP.y) * 2.3 + uTime * 1.6);
        vec3 deep = vec3(0.16, 0.56, 0.78), shallow = vec3(0.55, 0.92, 0.93);
        vec3 c = mix(deep, shallow, smoothstep(0.35, 1.0, r) + w1 * 0.08);
        vec3 v = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(v.y, 0.0), 3.0);
        c = mix(c, vec3(0.86, 0.95, 1.0), fres * 0.55);
        float sparkle = smoothstep(0.93, 1.0, w1 * 0.5 + w2 * 0.5) ;
        c += sparkle * 0.6;
        float foam = smoothstep(0.86, 0.97, r + w2 * 0.015);
        c = mix(c, vec3(1.0), foam * 0.7);
        gl_FragColor = vec4(c, mix(0.86, 0.5, smoothstep(0.6, 1.0, r)));
      }`,
  });
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 1, 48), mat);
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
export const buildMotes = (scene: THREE.Scene, count: number) => motes(scene, count, MAGIC_MOTES);

/** Drifting clouds; returns an updater (../../game/meadow/meadow.ts). */
export const buildClouds = clouds;
