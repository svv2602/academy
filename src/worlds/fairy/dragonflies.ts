/**
 * The dragonflies over the pond in the summer of the first world (the lead 2026-12-12: «стрекозы — да, раз запас 20: +1
 * вызов, над прудом, без тени и без касания, не в blockers»). Five of them, one mesh: each hovers over a lily pad, then
 * darts to another, its wings a-flutter - all of it in the vertex shader by the game's clock (`uTime`), no work of the
 * frame on the processor. No shadow, no tap, never hit by a ray (the walkthrough's blockers and the camera's look skip it);
 * drawn only where the pond is in sight (its bounding sphere is the pond's). They keep 1.5 m off her.
 *
 * Their look is the lead's of 2026-12-12: four see-through wings, near white with a darker rim so they read over the water
 * and over the green, their span 1.3 of the body; two big eyes at the sides of the head, a thick chest, a tail narrowing
 * to its end, the body of one colour; hovering most over the lily pads, where a light wing reads best.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uTime } from '../../core/materials';
import { mat } from '../../core/style';
import { placeAt as m4, seasonPart as part } from '../../game/season-things';
import { POND, WATER_Y } from './terrain';

/** How many, and their colours: a blue and a green body, darker eyes, the wings near white with a blue-grey rim. */
export const DRAGONFLIES = 5;
const BODY = ['#2f7fd0', '#3aa86a'] as const, EYE = ['#173e74', '#1d5a36'] as const, WING = '#eaf6fc', RIM = '#6f8fa6';
/** How see-through the wings are, and their rim (the lead: «альфа 0,65–0,7»). */
export const WING_ALPHA = 0.68;
const RIM_ALPHA = 0.85;
/** How much larger than drawn below: 0.66 m from the eyes to the tail's end (larger would be an insect near her height). */
const SIZE = 2.3;
/** m: how near her a dragonfly comes, along the ground (pushed out round her, never through her). */
export const KEEP_OFF = 1.5;
/** The wings' beat: up and down by this much of their reach (tan 17°, a small angle; they never stand upright). */
const BEAT = 0.3;
/** How many places a dragonfly hovers at (the lily pads of the pond, ./scenery.ts `lilies`; a ring if none). */
export const STOPS = 9;

/** A part marked as a wing (`aWing`: 0 the body, -1 left, 1 right) and by its opacity (`aAlpha`). */
function mark(g: THREE.BufferGeometry, side: number, alpha: number): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(new Float32Array(n).fill(side), 1));
  g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Float32Array(n).fill(alpha), 1));
  return g;
}

/** A flat oval in the ground's plane, `len` across x from x0 outward on `side`, `wide` along z, at y and z. */
const oval = (side: number, x0: number, len: number, wide: number, y: number, z: number) =>
  new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2).scale(len, 1, wide).translate(side * (x0 + len / 2), y, z);

/**
 * One dragonfly along +z: two big eyes side by side at the front, a thick chest, a tail narrowing to its end, four wings
 * spread to the sides from the chest, each a light oval on a slightly larger darker one (its rim).
 */
function oneParts(k: number): THREE.BufferGeometry[] {
  const body = BODY[k % BODY.length], eye = EYE[k % EYE.length];
  const out = [
    mark(part(new THREE.SphereGeometry(1, 7, 5).scale(0.03, 0.028, 0.045), body, m4(0, 0, 0.04)), 0, 1),
    mark(part(new THREE.CylinderGeometry(0.014, 0.005, 0.18, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.085), body, new THREE.Matrix4()), 0, 1),
  ];
  for (const s of [-1, 1]) out.push(mark(part(new THREE.SphereGeometry(0.024, 6, 4), eye, m4(s * 0.022, 0.006, 0.088)), 0, 1));
  for (const side of [-1, 1]) for (const [along, len] of [[0.05, 0.175], [0.02, 0.16]] as const) {
    out.push(mark(part(oval(side, 0.012, len + 0.012, 0.05, 0.014, along), RIM, new THREE.Matrix4()), side, RIM_ALPHA));
    out.push(mark(part(oval(side, 0.016, len, 0.038, 0.016, along), WING, new THREE.Matrix4()), side, WING_ALPHA));
  }
  return out;
}

/** The places the dragonflies hover at: over the pond's lily pads, or a ring over the water if there are none. */
function stopsOver(scene: THREE.Scene): THREE.Vector3[] {
  const lilies = scene.getObjectByName('lilies') as THREE.InstancedMesh | undefined;
  const m = new THREE.Matrix4(), out: THREE.Vector3[] = [];
  for (let i = 0; i < STOPS; i++) {
    if (lilies && i < lilies.count) { lilies.getMatrixAt(i, m); out.push(new THREE.Vector3().setFromMatrixPosition(m)); continue; }
    const a = (i / STOPS) * Math.PI * 2;
    out.push(new THREE.Vector3(POND.x + Math.cos(a) * POND.r * 0.6, WATER_Y, POND.z + Math.sin(a) * POND.r * 0.6));
  }
  for (const p of out) p.y = WATER_Y;
  return out;
}

/** The mesh of the dragonflies in `scene` (made once, on the summer's entry; the lily pads are already there). */
export function buildDragonflies(scene: THREE.Scene, her: () => THREE.Vector3): THREE.Mesh {
  const uHer = { value: new THREE.Vector3(0, 0, 1e4) }, uStops = { value: stopsOver(scene) };
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < DRAGONFLIES; k++) {
    const one = mergeGeometries(oneParts(k)).scale(SIZE, SIZE, SIZE);
    one.setAttribute('aId', new THREE.Float32BufferAttribute(new Float32Array(one.getAttribute('position').count).fill(k), 1));
    parts.push(one);
  }
  const geo = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  // the colours with their opacity (the see-through wings), one material: three draws it with the vertices' alpha
  const rgb = geo.getAttribute('color'), al = geo.getAttribute('aAlpha'), rgba = new Float32Array(rgb.count * 4);
  for (let i = 0; i < rgb.count; i++) rgba.set([rgb.getX(i), rgb.getY(i), rgb.getZ(i), al.getX(i)], i * 4);
  geo.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  geo.deleteAttribute('aAlpha');
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(POND.x, WATER_Y + 1, POND.z), POND.r + 2);
  const material = mat.own('cloth', '#ffffff') as THREE.MeshStandardMaterial;
  material.vertexColors = true;
  material.side = THREE.DoubleSide;
  material.transparent = true;
  material.userData.noSnow = true;
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime; sh.uniforms.uHer = uHer; sh.uniforms.uStops = uStops;
    sh.vertexShader = `uniform float uTime;\nuniform vec3 uHer;\nuniform vec3 uStops[${STOPS}];\nattribute float aId;\nattribute float aWing;\n
// the place a dragonfly (k) hovers at on the step i of its way: over a lily pad, the next one four pads on (all nine in turn)
vec3 stopAt(float i, float k) {
  int n = int(mod(i * 4.0 + k * 2.0, ${STOPS}.0));
  return uStops[n] + vec3(0.0, 0.5 + 0.08 * k, 0.0);
}\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  // a long hover over its pad (a small drift), then a dart in a low arc to the next
  float tt = uTime * (0.22 + 0.03 * aId) + aId * 3.1;
  float i = floor(tt), go = smoothstep(0.62, 0.95, fract(tt));
  vec3 from = stopAt(i, aId), to = stopAt(i + 1.0, aId);
  vec3 here = mix(from, to, go) + vec3(0.0, sin(go * 3.14159) * 0.5, 0.0)
    + vec3(sin(uTime * 1.3 + aId) * 0.12, sin(uTime * 2.1 + aId * 1.7) * 0.06, cos(uTime * 1.1 + aId * 2.3) * 0.12);
  // never through her: pushed out to KEEP_OFF round her along the ground
  vec2 off = here.xz - uHer.xz;
  float near = length(off);
  if (near < ${KEEP_OFF.toFixed(2)}) here.xz = uHer.xz + (near > 1e-3 ? off / near : vec2(1.0, 0.0)) * ${KEEP_OFF.toFixed(2)};
  vec2 dir = normalize((to - from).xz + vec2(1e-4, 0.0));
  mat3 turn = mat3(dir.y, 0.0, -dir.x, 0.0, 1.0, 0.0, dir.x, 0.0, dir.y);
  objectNormal = turn * objectNormal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  // the wings beat: up and down by their tips
  transformed.y += aWing * transformed.x * ${BEAT.toFixed(2)} * sin(uTime * 55.0 + aId * 2.0);
  transformed = turn * transformed + here;`);
  };
  material.customProgramCacheKey = () => 'dragonflies';
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'dragonflies';
  mesh.userData.stops = uStops.value;
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.onBeforeRender = () => { uHer.value.copy(her()); };
  scene.add(mesh);
  return mesh;
}
