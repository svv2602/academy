import * as THREE from 'three';
import { uSway } from '../../core/materials';
import { damp, lerp } from '../../core/util';
import { isWinter } from '../../game/season';
import type { Game } from '../../game/context';
import { PART_MAGIC, followMagic, partsMagic, partsTop, type Magic } from '../../game/magic';
import type { WorldScope } from '../../game/scope';
import type { CharacterDef, WorldSky } from '../../game/world';
import type { buildFireflies } from './fireflies';
import { HALF, ZONES, type ZoneId } from './layout';
import { FOREST_CLOUDS, FOREST_DOME_NAME } from './sky';
import { uBloom } from './undergrowth';

/**
 * The magic of the forest (WORLD-09, docs/worlds/world-2.md "Мир оживает"): every leaf of the Emerald given back - a
 * chain of a character finished - adds PART_MAGIC, the Emerald restored at the Old Oak brings it to 1. Read from the
 * progress the save holds: nothing new is stored.
 *
 * With no magic the forest is the evening the customer took (2026-11-21), its sky and light as they were; the magic
 * only adds to it, with what is already there - no model, no light:
 * - the sky a deeper gold, the haze further off, the sun and the sky light stronger;
 * - the paths glow: the lanterns, the windows of the village, the Oak's crown and the altar, dim with no magic;
 * - the fireflies of a glade wake when its character's chain is done (the owl's blue ones with Mudrena's), the ones
 *   along the paths with the magic (half of them with none);
 * - the wind bends the plants more, the flowers of the undergrowth open;
 * - butterflies over the glades from the first leaf;
 * - and once the Emerald is back, three wide soft bands of the evening's light (the one draw the magic adds).
 * The lights, the fireflies, the flowers and the wind come more with the first leaves (`alive`): two thirds with three.
 */

/** The evening with no magic (the customer's, 2026-11-21: ./index.ts SKY) and with all of it. */
export const MAGIC_LOOK = {
  background: ['#f4c79a', '#fcdc88'], haze: ['#ecc6a0', '#f6d8a0'], sun: ['#ffc685', '#ffd28e'],
  sunPower: [2.3, 3.2], hemiPower: [1.2, 1.7],
  /** m: where the haze begins (it ends where it did: the camera sees just past it). */
  fogNear: [HALF * 0.9, HALF * 1.6],
} as const;
/**
 * The evening of the forest's winter (WORLD-31 step 4, the concept «forest-winter»): a rose-lilac sky and haze, a
 * paler sun - the peach and gold of the summer's evening turned the snow beige (the pictures of 2026-12-12). The magic
 * still brings its gold.
 */
export const WINTER_MAGIC_LOOK = {
  background: ['#efd3dc', '#f8dcc8'], haze: ['#e8d3df', '#f3dcd0'], sun: ['#ffdccc', '#ffe2c0'],
} as const;
/** The glow of the lights of the forest: with no magic and with all of it (all of it - as they were made). */
export const MAGIC_GLOW: Record<string, readonly [number, number]> = {
  'lantern-light': [0.05, 1.2], 'house-windows': [0.1, 0.8], 'oak-crown': [0.05, 0.5], altar: [0.1, 0.8],
};
/**
 * How much of the change of the lights, the fireflies, the flowers and the wind a magic `m` brings: more of it with
 * the first leaves (the lead, 2026-11-22: a child must see the forest come alive after a leaf, on a phone's picture) -
 * three leaves bring two thirds of it. The sky and the haze follow `m` itself: their gold is the Emerald's.
 */
export const alive = (m: number) => Math.pow(Math.max(0, m), 0.6);
/** Whose chain wakes the fireflies of a glade; the glades of no one wake with the magic, as the paths'. */
export const GLADE_OF: Partial<Record<ZoneId, string>> = { village: 'borovik', owl: 'mudrena', grove: 'shustrik', ash: 'yasen', maze: 'kolyuchka' };
/** How much of the fireflies of the paths float with no magic. */
export const PATH_FLIES = 0.35;
/** How big a firefly that floats is with no magic and with all of it (1: as they were made). */
export const FLY_SIZE: readonly [number, number] = [0.75, 1.6];
/** How much stronger the wind bends the plants with all the magic (1: as they always swayed). */
export const MAGIC_SWAY = 1.5;
/** How open the flowers are with no magic (1 with all of it). */
export const BLOOM = 0.25;
/** The butterflies the magic brings, from the first leaf (all of them with the fifth). */
export const MAGIC_BUTTERFLIES = 8;
export const BUTTERFLY_FROM = 0.5 * PART_MAGIC;
/**
 * The rays of the evening (the lead, 2026-11-22: few, wide, very soft, warm, slanting from the sun, nothing at their
 * edges): a band of light at each of RAY_SPOTS (on the ground: between the central glade and the Oak - not through its
 * trunk -, the village, the grove), RAY_LENGTH m up toward the sun, leaning RAY_LEAN from the upright. As bright as
 * RAY_ALPHA in its middle with the Emerald back.
 */
export const RAY_SPOTS: readonly { x: number; z: number }[] = [
  { x: ZONES.center.x + (ZONES.oak.x - ZONES.center.x) * 0.4 - 7, z: ZONES.center.z + (ZONES.oak.z - ZONES.center.z) * 0.4 },
  { x: ZONES.village.x + 3, z: ZONES.village.z + 2 },
  { x: ZONES.grove.x + 4, z: ZONES.grove.z - 3 },
];
export const RAY_ALPHA = 0.28;
export const RAY_COLOUR = '#ffd89c';
export const RAY_LENGTH = 30;
/** m: how wide a band is on the ground and up at its end. */
export const RAY_WIDTH: readonly [number, number] = [16, 9];
export const RAY_LEAN = 0.6;
/** m from the camera: a band nearer than the first is gone, from the second whole (one the camera stands in is no white wall). */
export const RAY_NEAR: readonly [number, number] = [6, 18];
/**
 * The shader of a band: a flat strip along its axis, turned round the axis to face the camera wherever it stands (so
 * it is never seen edge-on, a slab), its light falling off to nothing across it (a bell) and at both ends, gone near the
 * camera and into the haze.
 */
const RAY_VERTEX = `
varying vec2 vAt; varying float vDist;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 world = modelMatrix * instanceMatrix;
  vec3 axis = normalize(mat3(world) * vec3(0.0, 1.0, 0.0));
  vec3 p = (world * vec4(0.0, 0.0, 0.0, 1.0)).xyz + axis * position.y * ${RAY_LENGTH.toFixed(1)};
  vec3 side = normalize(cross(axis, cameraPosition - p));
  p += side * position.x * mix(${RAY_WIDTH[0].toFixed(1)}, ${RAY_WIDTH[1].toFixed(1)}, position.y);
  vAt = position.xy;
  vDist = distance(cameraPosition, p);
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const RAY_FRAGMENT = `
uniform vec3 uColor; uniform float uOpacity;
varying vec2 vAt; varying float vDist;
#include <common>
#include <fog_pars_fragment>
void main() {
  float across = exp(-pow(vAt.x * 3.2, 2.0));
  float along = sin(PI * pow(clamp(vAt.y, 0.0, 1.0), 0.7));
  float a = uOpacity * across * along * smoothstep(${RAY_NEAR[0].toFixed(1)}, ${RAY_NEAR[1].toFixed(1)}, vDist);
  #ifdef USE_FOG
    a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  gl_FragColor = vec4(uColor, a);
}`;

/** Whether `c`'s chain is done: every step of it taken (its leaf given back). */
export const chainDone = (ws: Pick<Game['ws'], 'quests'>, c: CharacterDef) => (ws.quests[c.id] ?? 0) >= c.steps.length;

/** The magic of the forest's part of the save: the leaves given back, the Emerald restored. */
export function forestMagicOf(ws: Pick<Game['ws'], 'quests' | 'final'>, characters: readonly CharacterDef[]): number {
  return partsMagic(characters.filter((c) => chainDone(ws, c)).length, ws.final);
}

/** The bands of light (see RAY_SPOTS): one instanced mesh of strips, no shadow, hidden until the Emerald is back. */
export function buildRays(scene: THREE.Scene, groundY: (x: number, z: number) => number, toSun: THREE.Vector3) {
  // a strip x -0.5..0.5 across, y 0..1 along, in eight rows: its shape is the shader's
  const rows = 8, pos: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) pos.push(-0.5, r / rows, 0, 0.5, r / rows, 0);
  for (let r = 0; r < rows; r++) idx.push(r * 2, r * 2 + 1, r * 2 + 2, r * 2 + 1, r * 2 + 3, r * 2 + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(RAY_COLOUR) }, uOpacity: { value: 0 } }]),
    vertexShader: RAY_VERTEX, fragmentShader: RAY_FRAGMENT, fog: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  material.name = 'forest-rays';
  const mesh = new THREE.InstancedMesh(geo, material, RAY_SPOTS.length);
  const side = new THREE.Vector3(toSun.x, 0, toSun.z).normalize(), up = new THREE.Vector3(0, 1, 0);
  const lean = up.clone().multiplyScalar(Math.cos(RAY_LEAN)).addScaledVector(side, Math.sin(RAY_LEAN));
  const q = new THREE.Quaternion().setFromUnitVectors(up, lean), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  RAY_SPOTS.forEach((p, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, groundY(p.x, p.z), p.z), q, one)));
  // the strips are drawn wherever the shader takes them: whatever the camera looks at
  mesh.frustumCulled = false;
  mesh.name = 'forest-rays'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.visible = false;
  scene.add(mesh);
  return { mesh, material };
}

/**
 * The magic of the forest: built after the scenery, the decor and the fireflies (it finds their lights by name and
 * gives each a material of its own - the style's are shared), before the frame updates the fireflies.
 */
export function createForestMagic(g: Game, scope: WorldScope, o: { sky: WorldSky; fireflies: ReturnType<typeof buildFireflies>; characters: readonly CharacterDef[]; clouds?: THREE.InstancedMesh }): Magic {
  const { scene, ws, flies } = g;
  const bg = scene.background as THREE.Color, fog = scene.fog as THREE.Fog;
  let hemi: THREE.HemisphereLight | null = null;
  const glowing: { mat: THREE.MeshStandardMaterial; glow: readonly [number, number] }[] = [];
  const own = new Map<string, THREE.MeshStandardMaterial>();
  scene.traverse((x) => {
    if (x instanceof THREE.HemisphereLight) hemi = x;
    const glow = MAGIC_GLOW[x.name];
    if (!glow || !(x instanceof THREE.Mesh) || !(x.material instanceof THREE.MeshStandardMaterial)) return;
    const key = `${x.material.uuid}|${x.name}`;
    let mine = own.get(key);
    if (!mine) {
      mine = x.material.clone(); mine.name = `forest-magic:${x.name}`;
      own.set(key, mine); glowing.push({ mat: mine, glow });
    }
    x.material = mine;
  });
  const look = (k: 'background' | 'haze' | 'sun') => (isWinter() ? WINTER_MAGIC_LOOK : MAGIC_LOOK)[k].map((c) => new THREE.Color(c));
  const [bg0, bg1] = look('background'), [haze0, haze1] = look('haze'), [sun0, sun1] = look('sun');
  const rays = buildRays(scene, g.groundY, o.sky.sunOffset);
  // the dome of the sky and its clouds (./sky.ts): the dome's own steps follow the magic, the clouds glow warmer
  const dome = (scene.getObjectByName(FOREST_DOME_NAME) as THREE.Mesh | undefined)?.material as THREE.ShaderMaterial | undefined;
  const cloudMat = o.clouds?.material as THREE.MeshStandardMaterial | undefined;
  scope.own(() => {
    uSway.value = 1; uBloom.value = 1; flies.mesh.visible = true;
    for (const m of own.values()) m.dispose();
    rays.mesh.geometry.dispose(); rays.material.dispose();
  });

  // the fireflies: which wake with whose chain; the paths' ones by their rank (the first PATH_FLIES of them with none).
  // With a debug value of the magic (its pictures) a glade wakes as its chain's leaf would bring it: the k-th character's
  // glade from the magic of k + 1 leaves.
  const ff = o.fireflies, byId = new Map(o.characters.map((c) => [c.id, c]));
  const free = ff.flies.map((f, i) => (f.zone && GLADE_OF[f.zone] ? -1 : i)).filter((i) => i >= 0);
  const rank = new Float32Array(ff.flies.length);
  free.forEach((i, k) => { rank[i] = (k + 0.5) / free.length; });
  const flyTarget = (i: number, m: number) => {
    const z = ff.flies[i].zone, who = z ? GLADE_OF[z] : undefined;
    if (who) {
      const c = byId.get(who)!;
      if (forced) return m >= (o.characters.indexOf(c) + 1) * PART_MAGIC - 1e-6 ? 1 : 0;
      return chainDone(ws, c) ? 1 : 0;
    }
    return rank[i] <= PATH_FLIES + (1 - PATH_FLIES) * alive(m) ? 1 : 0;
  };

  // the butterflies of the magic: over the glades, no size until the magic brings them
  const colours = ['#ffd1ec', '#fff2a8', '#bfe8ff', '#e2ccff', '#ffffff'];
  const glades = Object.values(ZONES);
  const bfs = Array.from({ length: MAGIC_BUTTERFLIES }, (_, i) => {
    const z = glades[i % glades.length], a = i * 2.4;
    const id = flies.add(z.x + Math.cos(a) * 3, z.z + Math.sin(a) * 3, 3, colours[i % colours.length]);
    flies.flies[id].scale = 0;
    return flies.flies[id];
  });
  const first = flies.flies.length - MAGIC_BUTTERFLIES;
  const top = partsTop(o.characters.length);

  let forced = false;
  const magic = followMagic(() => forestMagicOf(ws, o.characters), (m, dt) => {
    bg.copy(bg0).lerp(bg1, m);
    fog.color.copy(haze0).lerp(haze1, m);
    if (dome) dome.uniforms.uGlow.value = m;
    if (cloudMat) cloudMat.emissiveIntensity = lerp(FOREST_CLOUDS.glowLevel.base, FOREST_CLOUDS.glowLevel.full, m);
    o.sky.sun.color.copy(sun0).lerp(sun1, m);
    const a = alive(m);
    // the haze lifts with the lights: the forest is seen further, clearer
    fog.near = lerp(MAGIC_LOOK.fogNear[0], MAGIC_LOOK.fogNear[1], a);
    o.sky.sun.intensity = lerp(MAGIC_LOOK.sunPower[0], MAGIC_LOOK.sunPower[1], a);
    if (hemi) (hemi as THREE.HemisphereLight).intensity = lerp(MAGIC_LOOK.hemiPower[0], MAGIC_LOOK.hemiPower[1], a);
    for (const { mat, glow } of glowing) mat.emissiveIntensity = lerp(glow[0], glow[1], a);
    uSway.value = lerp(1, MAGIC_SWAY, a);
    uBloom.value = lerp(BLOOM, 1, a);
    // a firefly comes and goes over half a second (dt 0: at once - the first frame, the debug value)
    const k = dt > 0 ? damp(4, dt) : 1;
    const size = lerp(FLY_SIZE[0], FLY_SIZE[1], a);
    for (let i = 0; i < ff.lit.length; i++) ff.lit[i] += (flyTarget(i, m) * size - ff.lit[i]) * k;
    const shown = THREE.MathUtils.clamp((m - BUTTERFLY_FROM) / (top - BUTTERFLY_FROM), 0, 1) * MAGIC_BUTTERFLIES;
    bfs.forEach((f, i) => { f.scale = THREE.MathUtils.clamp(shown - i, 0, 1); });
    // the flock is drawn only while it has a butterfly of a size: the forest has no others
    flies.mesh.visible = first > 0 || bfs.some((f) => f.scale > 0);
    // the rays are the Emerald's: only over the magic the leaves cannot give
    const ray = THREE.MathUtils.clamp((m - top) / (1 - top), 0, 1);
    rays.material.uniforms.uOpacity.value = ray * RAY_ALPHA;
    rays.mesh.visible = ray > 0;
  });
  return {
    get value() { return magic.value; },
    get target() { return magic.target; },
    update: (dt) => magic.update(dt),
    set: (v) => { forced = v !== null; magic.set(v); },
  };
}
