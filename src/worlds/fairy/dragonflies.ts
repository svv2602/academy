/**
 * The dragonflies over the pond in the summer of the first world (the lead 2026-12-12: «стрекозы — да, раз запас 20: +1
 * вызов, над прудом, без тени и без касания, не в blockers»). Five of them, one mesh: each hovers, then darts to its next
 * place over the water, its wings a-flutter - all of it in the vertex shader by the game's clock (`uTime`), no work of the
 * frame on the processor. No shadow, no tap, never hit by a ray (the walkthrough's blockers and the camera's look skip it);
 * drawn only where the pond is in sight (its bounding sphere is the pond's).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uTime } from '../../core/materials';
import { mat } from '../../core/style';
import { placeAt as m4, seasonPart as part } from '../../game/season-things';
import { POND, WATER_Y } from './terrain';

/** How many, and their colours: a blue and a green body, the wings a pale glassy blue (under the bloom's threshold). */
export const DRAGONFLIES = 5;
const BODY = ['#2f7fd0', '#3aa86a'] as const, WING = '#bcd8e6', EYE = '#24456e';
/** How much larger than a real one: a dragonfly of the game reads from her camera across the pond (0.57 m long). */
const SIZE = 2.2;

/** One dragonfly along +z, its middle at the origin: a slim body, a head, four wings (marked by `aWing`: -1 left, 1 right). */
function oneParts(k: number): THREE.BufferGeometry[] {
  const body = BODY[k % BODY.length];
  const out = [
    part(new THREE.CylinderGeometry(0.012, 0.007, 0.26, 4).rotateX(Math.PI / 2).translate(0, 0, -0.06), body, new THREE.Matrix4()),
    part(new THREE.OctahedronGeometry(0.022, 0).scale(1, 0.8, 1), EYE, m4(0, 0, 0.08)),
  ];
  for (const w of out) w.setAttribute('aWing', new THREE.Float32BufferAttribute(new Float32Array(w.getAttribute('position').count), 1));
  for (const side of [-1, 1]) for (const along of [0.035, -0.005]) {
    const wing = part(new THREE.PlaneGeometry(0.15, 0.035).rotateX(-Math.PI / 2).translate(side * 0.08, 0.008, along), WING, new THREE.Matrix4());
    wing.setAttribute('aWing', new THREE.Float32BufferAttribute(new Float32Array(wing.getAttribute('position').count).fill(side), 1));
    out.push(wing);
  }
  return out;
}

/** The mesh of the dragonflies in `scene` (made once, on the summer's entry). */
export function buildDragonflies(scene: THREE.Scene): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < DRAGONFLIES; k++) {
    const one = mergeGeometries(oneParts(k)).scale(SIZE, SIZE, SIZE);
    one.setAttribute('aId', new THREE.Float32BufferAttribute(new Float32Array(one.getAttribute('position').count).fill(k), 1));
    parts.push(one);
  }
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(POND.x, WATER_Y + 1, POND.z), POND.r + 2);
  const material = mat.own('cloth', '#ffffff') as THREE.MeshStandardMaterial;
  material.vertexColors = true;
  material.side = THREE.DoubleSide;
  material.userData.noSnow = true;
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = `uniform float uTime;\nattribute float aId;\nattribute float aWing;\n
// the place of a dragonfly at the step s of its way: a loose loop over the water, its own (k)
vec3 flyAt(float s, float k) {
  float a = s * 1.3 + k * 1.7;
  return vec3(${POND.x.toFixed(2)} + cos(a) * (2.5 + 1.8 * sin(s * 0.7 + k)) + sin(a * 2.3 + k) * 1.2,
              ${(WATER_Y + 0.7).toFixed(2)} + 0.35 * sin(s * 1.9 + k * 2.0) + 0.25 * k / ${DRAGONFLIES}.0,
              ${POND.z.toFixed(2)} + sin(a) * (2.2 + 1.5 * cos(s * 0.5 + k)) + cos(a * 1.7 + k) * 1.0);
}\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  // a hover, then a dart: the way's step stands still most of the time and jumps on
  float tt = uTime * (0.45 + 0.08 * aId) + aId * 3.1;
  float st = floor(tt) + smoothstep(0.55, 0.9, fract(tt));
  vec3 here = flyAt(st, aId), ahead = flyAt(st + 0.08, aId);
  vec2 dir = normalize((ahead - here).xz + vec2(1e-4, 0.0));
  mat3 turn = mat3(dir.y, 0.0, -dir.x, 0.0, 1.0, 0.0, dir.x, 0.0, dir.y);
  objectNormal = turn * objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  // the wings beat: up and down by their tips
  transformed.y += aWing * transformed.x * 0.5 * sin(uTime * 55.0 + aId * 2.0);
  transformed = turn * transformed + here;`);
  };
  material.customProgramCacheKey = () => 'dragonflies';
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'dragonflies';
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.raycast = () => {};
  scene.add(mesh);
  return mesh;
}
