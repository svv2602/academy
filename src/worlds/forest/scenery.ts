import * as THREE from 'three';
import { staticGeo, texturedParts, type Part } from '../../core/assets';
import { instanced, instancedPack, instancedParts, type Cell, type Placement } from '../../core/instancing';
import { footGeometry, footVariant } from './tree-feet';
import { ashGeometry } from './ash';
import { fadeAtCamera, propMaterial } from '../../core/materials';
import { mulberry32 } from '../../core/util';
import { isWinter } from '../../game/season';
import { ALTAR, ARRIVAL, HALF, HOLLOW, LANDMARKS, OAK, OWL_TREE, PATHS, ROUTE, SCALE, SECRET_CLEARINGS, STREAM, STREAM_HALF, ZONES, inMaze, type Place } from './layout';
import { WATER_Y, colliders, height, lineDist, pathDist, streamDist } from './terrain';
import { BIG_MUSHROOM, BIG_MUSHROOMS, BIG_MUSHROOM_WALL, bigMushroomAt } from './en-places';
import { buildBigMushrooms, buildHouses, buildTower } from './village';

/**
 * The trees of the forest (plan A of its look, 2026-11-21): models of the core (nature_pack, Quaternius CC0 - their
 * weight is the core's already, nothing new is downloaded), each kind merged into one geometry of flat colours
 * (`staticGeo`) and drawn as instances by ground cells: one draw call a kind and a cell. The grove's are the same
 * leafy trees with their leaves orange (its accent, WORLD-10).
 */
/** The leafy tree and the spruce (a third of the trees: the spruce has a half more triangles). */
export const TREE_KINDS = [['nature_pack/CommonTree_4', 7], ['nature_pack/PineTree_1', 8.5]] as const;
/** The leaves of an evening forest, deeper than the packs' spring green; the grove's orange (its accent). */
const LEAVES: readonly Record<string, string>[] = [{ Green: '#4f8a4a', DarkGreen: '#3c7442' }, { Green: '#2f6b4c' }];
const GROVE_LEAVES = { Green: '#e8913a', DarkGreen: '#d4731f' };
/**
 * The trees near her, as the first world's valley has them (the customer's word of 2026-12-07, «да, лес и небо»): the
 * textured trees of the core's kit (nature2, MegaKit CC0 - nothing new is downloaded), three leafy kinds and two
 * spruces, each at the height of the flat tree it stands for (the robins sit on a crown 7 m high, ./critters.ts). Within
 * NEAR_R m of her a tree is drawn by them, farther by the flat one of TREE_KINDS: one pack a kind and a part for the near
 * ones (`nearTrees`), so the frame draws a few calls more however many trees are near.
 */
export const NEAR_LEAFY: readonly (readonly [string, number])[] = [['CommonTree3', 7], ['CommonTree5', 7]];
export const NEAR_SPRUCE: readonly (readonly [string, number])[] = [['Pine5', 8.5]];
/** m from her: the trees drawn textured; she moves NEAR_STEP m before the near ones are chosen again. */
export const NEAR_R = 20, NEAR_STEP = 2;
/**
 * The tints of the near trees (the texture's colour times this): the leaves of an evening forest, each tree a little
 * other than its neighbour; the grove's leaves are the texture's greys tinted orange (its accent, WORLD-10).
 */
const LEAF_TINT = new THREE.Color('#7fa36e'), SPRUCE_TINT = new THREE.Color('#6f9a7c'), GROVE_TINT = new THREE.Color('#ffa24a'), GROVE_LIFT = 1.9;
export interface Flora { trees: THREE.BufferGeometry[]; grove: THREE.BufferGeometry; leafy: Part[][]; spruce: Part[][] }
export async function loadFlora(): Promise<Flora> {
  const N = (n: string, h: number) => texturedParts('nature2/' + n, h, 'sphere');
  const [trees, grove, leafy, spruce] = await Promise.all([
    Promise.all(TREE_KINDS.map(([p, h], k) => staticGeo(p, h, LEAVES[k]))), staticGeo('nature_pack/CommonTree_4', 7, GROVE_LEAVES),
    Promise.all(NEAR_LEAFY.map(([n, h]) => N(n, h))), Promise.all(NEAR_SPRUCE.map(([n, h]) => N(n, h))),
  ]);
  return { trees, grove, leafy, spruce };
}

/** The near kind of the i-th tree of placeTrees: a spruce (i % 3 = 0, as the flat ones) or a leafy one, mixed. */
export function nearKind(i: number): { spruce: boolean; k: number } {
  if (i % 3 === 0) return { spruce: true, k: Math.floor(i / 3) % NEAR_SPRUCE.length };
  // a hash, not i % 3: the neighbours of a glade are not one kind in a row
  return { spruce: false, k: ((i * 2654435761) >>> 0) % NEAR_LEAFY.length };
}

/** The indices of the trees within `r` of (x, z). Pure: the test holds what is near. */
export function nearOf(trees: readonly { x: number; z: number }[], x: number, z: number, r = NEAR_R): number[] {
  const out: number[] = [];
  trees.forEach((t, i) => { if (Math.hypot(t.x - x, t.z - z) < r) out.push(i); });
  return out;
}

/**
 * The forest of the grey build in simple shapes at their real sizes (WORLD-12): trees as a trunk and a crown, the
 * houses of the village as a stem and a cap, the arch of the maze, the stream and its bridges, the Old Oak. Each kind
 * is one instanced mesh; the colours are the zones' accents of the document (the gnomes red caps, the owl blue
 * fireflies, the squirrels orange leaves). Models replace them once the customer has accepted the grey build.
 */

/** The squirrel's tracks (the path from the grove to the Ash) and the half-width of the clearing along them, m. */
const TRACKS = PATHS[PATHS.length - 1];
export const CLEARING = 7;
/** m from the axis of the owl's tree to its hollow: on the bark (the trunk is 0.86 m across its radius at the hollow's height). */
export const HOLLOW_ON_BARK = 0.9;
/**
 * The lines of sight of the route (WORLD-10): from every target to the landmark of the next one, no tree stands within
 * SIGHT m (a crown's width) - the landmark of the next target is seen from each (tools/forest-grey.mjs measures it).
 */
export const SIGHT = 3.2;
export const SIGHT_SHORT = 8;
/** The lines of sight, each stopped SIGHT_SHORT m before its landmark: the trees that are the landmark (the grove) stay. */
export const sightLines = (): Place[][] => ROUTE.slice(1).map((b, i) => {
  const from = ZONES[ROUTE[i]], to = LANDMARKS[b], d = Math.hypot(to.x - from.x, to.z - from.z) || 1, k = Math.max(0, d - SIGHT_SHORT) / d;
  return [from, { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k }];
});

/** The line of sight from where she comes out of the hub's arch to the landmark of the village, stopped as the others. */
export const arrivalSight = (): Place[] => {
  const from = ARRIVAL, to = LANDMARKS.village, d = Math.hypot(to.x - from.x, to.z - from.z) || 1, k = Math.max(0, d - SIGHT_SHORT) / d;
  return [from, { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k }];
};

/**
 * m² of the map a tree: 60 in the grey build (its trees a trunk and a crown, a few dozen triangles); 90 with the models
 * (2026-11-21: at 60 the frame from the central glade had 807 thousand triangles, over the 650 of TECH-06).
 */
export const TREE_AREA = 90;
/** m: only the cells of trees whose middle is within this and their radius of her cast a shadow (the sun's shadow covers ±26 m round her). */
export const TREE_SHADOW = 12;

/** A placed thing: where, how big, turned how. */
interface Put { x: number; z: number; s: number; rot?: number }

/** The gnomes' mushroom houses round the middle of the village (those clear of the paths), deterministic. */
export function villageHouses(): Put[] {
  return Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    return { x: ZONES.village.x + Math.cos(a) * 6.5, z: ZONES.village.z + Math.sin(a) * 6.5, s: 1, rot: a };
  }).filter((h) => pathDist(h.x, h.z) > 2.6);
}
/** m over the ground: the top of a house's stem, where its cap starts (./village.ts mushroomHouse(3.6, 1.2): 3.6 x 0.62). */
export const HOUSE_STEM_TOP = 3.6 * 0.62;

/** The trees of the forest, deterministic: away from the paths, the zones, the stream and each other. */
export function placeTrees(seed = 7): { trees: Put[]; rim: Put[] } {
  const rnd = mulberry32(seed), trees: Put[] = [], rim: Put[] = [];
  const zones = Object.values(ZONES);
  // the clearing along the squirrel's tracks: from the grove the Ash is seen over its whole length (WORLD-10; the grove's
  // tall crowns hid it at 51 and 77 m)
  const sights = sightLines();
  const clear = (x: number, z: number) => pathDist(x, z) > 3.5 && lineDist(TRACKS, x, z) > CLEARING && sights.every((l) => lineDist(l, x, z) > SIGHT) && streamDist(x, z) > STREAM_HALF + 2
    && zones.every((p) => Math.hypot(p.x - x, p.z - z) > 8) && Math.hypot(OWL_TREE.x - x, OWL_TREE.z - z) > 5
    && !inMaze(x, z, 1.5) && Math.hypot(ALTAR.x - x, ALTAR.z - z) > 9;
  // about one tree on TREE_AREA m² of the map: the density stays the same whatever the stretch of the map
  const want = Math.round((Math.PI * HALF * HALF) / TREE_AREA);
  for (let tries = 0; trees.length < want && tries < want * 40; tries++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (HALF - 3), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!clear(x, z) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.2)) continue;
    trees.push({ x, z, s: 0.8 + rnd() * 0.5, rot: rnd() * 6.28 });
  }
  // the places of the secrets (./layout.ts): their trees taken out after the rest are placed, so that every other tree
  // of the forest stands where it stood before them
  const open = (t: Put) => SECRET_CLEARINGS.every((c) => Math.hypot(c.x - t.x, c.z - t.z) > c.clear);
  for (let i = trees.length - 1; i >= 0; i--) if (!open(trees[i])) trees.splice(i, 1);
  // the line of sight from where she comes out of the hub's arch (./layout.ts ARRIVAL) to the village: the route's lines
  // start at the middles of the zones, and the middle of the central glade is the arch itself; its trees taken out after
  // the rest are placed too
  const fromArrival = arrivalSight();
  for (let i = trees.length - 1; i >= 0; i--) if (lineDist(fromArrival, trees[i].x, trees[i].z) <= SIGHT) trees.splice(i, 1);
  // the spruces of the edge: thick, past the edge of the map, where nobody walks
  const ring = Math.round((2 * Math.PI * HALF) / 2.6);
  for (let i = 0; i < ring * 3; i++) {
    const a = (i / ring) * Math.PI * 2 + rnd() * 0.4, r = HALF + 1 + (i % 3) * 4.5 + rnd() * 2;
    rim.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 1 + rnd() * 0.6, rot: rnd() * 6.28 });
  }
  return { trees, rim };
}

/**
 * The leafy trees of the forest as they stand (the grove's 1.35 times larger): the robins sit on their crowns and the
 * squirrels run between their feet (./critters.ts). A third of the trees are spruces (`buildScenery`: k = 1 when i % 3 = 0).
 */
export function leafyTrees(): Put[] {
  const { trees } = placeTrees();
  const grove = (t: Put) => Math.hypot(t.x - ZONES.grove.x, t.z - ZONES.grove.z) < 16 * SCALE;
  return trees.flatMap((t, i) => (grove(t) ? [{ ...t, s: t.s * 1.35 }] : i % 3 === 0 ? [] : [t]));
}

/** Where the paths cross the stream (./terrain.ts): there the bridges lie. */
export { bridges } from './terrain';

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });

/** The stream's ice in the winter (WORLD-31 step 4, the concept «forest-winter»): its colours, how far in from each bank. */
export const STREAM_ICE = { ice: '#e4f1f8', crack: '#b8d4e2', water: '#3f7f9a', from: 0.35, to: 0.75 } as const;
/**
 * The stream in the winter: a rim of ice from each bank - white-blue, nearly opaque, a few cracks - and the water dark and
 * still in the middle. Its own material's shader, by `aAcross` (-1 a bank, 1 the other): no draw call, no triangle.
 */
function streamIce(m: THREE.MeshStandardMaterial) {
  const c = (hex: string) => new THREE.Color(hex).toArray().map((v) => v.toFixed(3)).join(', ');
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aAcross;\nvarying float vAcross;\nvarying vec2 vIceW;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAcross = aAcross;\n  vIceW = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = 'varying float vAcross;\nvarying vec2 vIceW;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    float wob = sin(vIceW.x * 1.7 + sin(vIceW.y * 0.9) * 2.0) * 0.08 + sin(vIceW.y * 3.1 + vIceW.x) * 0.04;
    float ice = smoothstep(${STREAM_ICE.from.toFixed(2)}, ${STREAM_ICE.to.toFixed(2)}, abs(vAcross) + wob);
    float crack = smoothstep(0.035, 0.0, abs(fract(vIceW.x * 0.45 + vIceW.y * 0.3 + wob * 3.0) - 0.5) - 0.46) * ice;
    vec3 col = mix(vec3(${c(STREAM_ICE.water)}), vec3(${c(STREAM_ICE.ice)}), ice);
    diffuseColor.rgb = mix(col, vec3(${c(STREAM_ICE.crack)}), crack * 0.6);
    diffuseColor.a = mix(0.85, 0.97, ice);
  }`);
  };
  m.customProgramCacheKey = () => 'forest-stream-ice';
  m.roughness = 0.2;
}

/** One instanced mesh of `geo` at every `put`, standing on the ground; `y` lifts each. */
function instances(scene: THREE.Scene, name: string, geo: THREE.BufferGeometry, material: THREE.Material, puts: readonly Put[], y = 0, shadow = true) {
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, puts.length));
  mesh.name = name; mesh.count = puts.length;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
  puts.forEach((t, i) => mesh.setMatrixAt(i, m4.compose(p.set(t.x, height(t.x, t.z) + y * t.s, t.z), q.setFromAxisAngle(up, t.rot ?? 0), s.setScalar(t.s))));
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

/**
 * The near trees (NEAR_LEAFY, NEAR_SPRUCE): a pack a kind and a part, with room for every tree of its kind, drawing only
 * the ones within NEAR_R of her; each of them is left out of its flat cell (`far`) while it is near. Returns the update: a call a frame, it chooses again only after she moved NEAR_STEP m.
 */
function nearPacks(scene: THREE.Scene, flora: Flora, trees: readonly (Placement & { grove: boolean })[], far: readonly { mesh: THREE.InstancedMesh; slot: number }[]) {
  const SWAY = 0.0035, q =new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sv = new THREE.Vector3();
  const base = trees.map((t) => new THREE.Matrix4().compose(v.set(t.x, height(t.x, t.z) - 0.05, t.z), q.setFromAxisAngle(up, t.rot), sv.setScalar(t.s)));
  // each tree a little other than its neighbour: the hue and the light of its leaves, the light of its bark
  // (lifted after the shift: a colour over 1 has its lightness clipped by HSL - it came out white)
  const jitter = (i: number, c: THREE.Color, dh: number, dl: number, lift = 1) => { const r = mulberry32(1000 + i); return c.clone().offsetHSL((r() - 0.5) * dh, 0, (r() - 0.5) * dl).multiplyScalar(lift); };
  interface Pack { mesh: THREE.InstancedMesh; trees: number[]; tints: THREE.Color[] | null }
  const packs: Pack[] = [];
  const add = (parts: Part[], list: number[], tint: (i: number) => THREE.Color, saturation = 1, leafy = false) => {
    if (!list.length || !parts.length) return;
    const tints = list.map(tint);
    // a leafy kind's material its own (`kind`): the spruces' share its texture, and must not take its mark
    for (const c of instancedParts(scene, height, parts, list.map((i) => trees[i]), SWAY, true, 'one', saturation, leafy ? 'leafy' : '')) {
      // the leaves of a leafy kind bloom in the spring and turn in the autumn (src/game/snow.ts), a spruce's do not
      if (leafy) for (const m of [c.mesh.material].flat()) m.userData.leafy = true;
      // the colours set before the first frame: the program is built with them
      tints.forEach((t, j) => c.mesh.setColorAt(j, t));
      c.mesh.count = 0; c.mesh.visible = false;
      c.mesh.name = 'trees-near';
      packs.push({ mesh: c.mesh, trees: list, tints });
    }
  };
  const bark = (i: number) => jitter(i, new THREE.Color('#d8cfc4'), 0, 0.12);
  const kinds = [...flora.leafy.map((parts, k) => ({ parts, spruce: false, k })), ...flora.spruce.map((parts, k) => ({ parts, spruce: true, k }))];
  for (const { parts, spruce, k } of kinds) {
    const mine = trees.map((_, i) => i).filter((i) => { const n = nearKind(i); return n.spruce === spruce && n.k === k; });
    const leaves = parts.filter((p) => p.cutout), wood = parts.filter((p) => !p.cutout);
    add(wood, mine, bark);
    add(leaves, mine.filter((i) => !trees[i].grove), (i) => jitter(i, spruce ? SPRUCE_TINT : LEAF_TINT, 0.06, 0.1), 1, !spruce);
    // the grove's leaves: the texture's greys tinted orange (`saturation` 0: the green would make it brown)
    add(leaves, mine.filter((i) => trees[i].grove), (i) => jitter(i, GROVE_TINT, 0.04, 0.12, GROVE_LIFT), 0, !spruce);
  }
  // their feet: roots, moss, on half of them mushrooms (./tree-feet.ts); no shadow - they lie on the ground
  const footMat = propMaterial();
  for (const v of [0, 1] as const) {
    const list = trees.map((_, i) => i).filter((i) => footVariant(i) === v), mesh = instancedPack(scene, height, footGeometry(v === 1), footMat, list.map((i) => trees[i]), false);
    if (!mesh) continue;
    mesh.count = 0; mesh.visible = false; mesh.name = 'tree-feet';
    packs.push({ mesh, trees: list, tints: null });
  }
  // the flat cells: the trees of each in their slots' order; a cell draws its trees that are not near, packed to its
  // front (a matrix scaled to nothing is drawn all the same, its triangles counted), none - not at all
  const cellsOf = new Map<THREE.InstancedMesh, number[]>();
  far.forEach((f, i) => { if (!f) return; const l = cellsOf.get(f.mesh) ?? cellsOf.set(f.mesh, []).get(f.mesh)!; l[f.slot] = i; });
  let shown = new Set<number>(), lx = Infinity, lz = Infinity;
  return (x: number, z: number) => {
    if (Math.hypot(x - lx, z - lz) < NEAR_STEP) return;
    lx = x; lz = z;
    const now = new Set(nearOf(trees, x, z));
    const touched = new Set<THREE.InstancedMesh>();
    for (const i of shown) if (!now.has(i) && far[i]) touched.add(far[i].mesh);
    for (const i of now) if (!shown.has(i) && far[i]) touched.add(far[i].mesh);
    for (const mesh of touched) {
      let n = 0;
      for (const i of cellsOf.get(mesh)!) if (!now.has(i)) mesh.setMatrixAt(n++, base[i]);
      mesh.count = n; mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    shown = now;
    for (const p of packs) {
      let n = 0;
      p.trees.forEach((i, j) => {
        if (!now.has(i)) return;
        p.mesh.setMatrixAt(n, base[i]);
        if (p.tints) p.mesh.setColorAt(n, p.tints[j]);
        n++;
      });
      p.mesh.count = n; p.mesh.visible = n > 0;
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
      if (n) p.mesh.computeBoundingSphere();
    }
  };
}

/** The forest in the scene, and its colliders. */
export function buildScenery(scene: THREE.Scene, flora: Flora) {
  const { trees, rim } = placeTrees();
  for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s });
  // the kinds of trees mixed; the grove's are orange and taller than the forest's: their crowns are its landmark (WORLD-10)
  const grove = (t: Put) => Math.hypot(t.x - ZONES.grove.x, t.z - ZONES.grove.z) < 16 * SCALE;
  const treeMat = propMaterial(0.0035);
  // a tree between the camera and her, or at the lens, is looked through (src/core/materials.ts fadeAtCamera)
  const sway = treeMat.onBeforeCompile.bind(treeMat);
  treeMat.onBeforeCompile = (sh, r) => { sway(sh, r); fadeAtCamera(sh); };
  treeMat.customProgramCacheKey = () => 'forest-tree|sway|fade';
  // the grove's trees are 1.35 times larger, near and far
  const at = (i: number) => { const t = trees[i]; return { x: t.x, z: t.z, s: grove(t) ? t.s * 1.35 : t.s, rot: t.rot ?? 0 }; };
  const all = trees.map((_, i) => i);
  // the flat trees, by ground cells; `far[i]` - the cell and the slot of the i-th tree, to hide it while it is drawn near
  const far: { mesh: THREE.InstancedMesh; slot: number }[] = [];
  // the spring and the autumn (WORLD-31) bloom and turn the leaves of the leafy trees, not the spruces' needles: the flat
  // spruces wear a copy of the trees' material (the same program, no draw call more), the leafy ones the marked one
  // (src/game/snow.ts: `leafy` changes the green of a material's colour only, so the bark stays bark)
  treeMat.userData.leafy = true;
  const spruceMat = treeMat.clone();
  spruceMat.onBeforeCompile = treeMat.onBeforeCompile; spruceMat.customProgramCacheKey = treeMat.customProgramCacheKey;
  spruceMat.userData = {};
  const flat = (geo: THREE.BufferGeometry, list: number[], name: string, material = treeMat) => instanced(scene, height, geo, material, list.map(at), true)
    .map((c: Cell) => { c.mesh.name = name; c.idx.forEach((j, slot) => { far[list[j]] = { mesh: c.mesh, slot }; }); return c.mesh; });
  const cells = flora.trees.flatMap((geo, k) => flat(geo, all.filter((i) => !grove(trees[i]) && (i % 3 === 0 ? 1 : 0) === k), `trees-${k}`, k === 1 ? spruceMat : treeMat));
  cells.push(...flat(flora.grove, all.filter((i) => grove(trees[i])), 'trees-grove'));
  const near = nearPacks(scene, flora, trees.map((t, i) => ({ ...at(i), grove: grove(t) })), far);
  // the big mushrooms of Pip's command round the central glade (LEARN-23, ./en-places.ts): a mesh each, drawn only
  // while she is near it - the forest's frame is close to its budget of draw calls (TECH-06)
  const mushrooms = buildBigMushrooms(BIG_MUSHROOM.h, BIG_MUSHROOM.r, BIG_MUSHROOMS.map((p) => ({ x: p.x, y: height(p.x, p.z), z: p.z, rot: p.rot })));
  for (const m of mushrooms) { m.visible = false; scene.add(m); }
  for (const p of BIG_MUSHROOMS) colliders.push({ x: p.x, z: p.z, r: BIG_MUSHROOM_WALL });
  /**
   * Every frame: a cell of trees casts its shadow only while its middle is within TREE_SHADOW m (and its own radius) of
   * her, and none while she is `aloft` on the leaf (./leaf-flight-play.ts: the frame from up there is at its budget); each big mushroom is drawn, and casts its shadow, by where she is (./en-places.ts bigMushroomAt).
   */
  const shadows = (x: number, z: number, aloft = false) => {
    near(x, z);
    for (const m of cells) { const b = m.boundingSphere!; m.castShadow = !aloft && Math.hypot(b.center.x - x, b.center.z - z) < TREE_SHADOW + b.radius; }
    mushrooms.forEach((m, i) => { const near = bigMushroomAt(i, x, z); m.visible = near.shown; m.castShadow = near.shadow; });
  };
  instances(scene, 'rim', new THREE.ConeGeometry(2.4, 9, 6).translate(0, 4.2, 0), mat('#2c5a46'), rim, 0, false);

  // the gnomes' village: five mushroom houses round its middle
  const houses = villageHouses();
  // over the top of a house's stem she is on its roof (the trampoline's secret, ./secrets.ts): its wall holds her no more
  for (const h of houses) colliders.push({ x: h.x, z: h.z, r: 1.4, top: height(h.x, h.z) + HOUSE_STEM_TOP });
  // their doors to the middle of the village (the houses stand round it, `rot` their angle round it)
  buildHouses(scene, houses.map((h) => ({ x: h.x, y: height(h.x, h.z), z: h.z, rot: Math.atan2(ZONES.village.x - h.x, ZONES.village.z - h.z) })));
  // the grove's great orange tree at the edge of its glade: the grove's landmark (WORLD-10)
  const big = new THREE.Group();
  big.add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1, 6, 9).translate(0, 3, 0), mat('#7a5a3e')));
  big.add(new THREE.Mesh(new THREE.IcosahedronGeometry(3.6, 0).translate(0, 8, 0), mat('#f0952e')));
  big.position.set(LANDMARKS.grove.x, height(LANDMARKS.grove.x, LANDMARKS.grove.z), LANDMARKS.grove.z);
  big.name = 'landmark-grove';
  big.traverse((o) => { o.castShadow = true; });
  scene.add(big);
  colliders.push({ x: LANDMARKS.grove.x, z: LANDMARKS.grove.z, r: 1.1 });

  // the elder's house: a mushroom tower over the trees, the village's landmark (WORLD-10)
  const tower = buildTower();
  tower.position.set(LANDMARKS.village.x, height(LANDMARKS.village.x, LANDMARKS.village.z), LANDMARKS.village.z);
  // its door to the village's middle
  tower.rotation.y = Math.atan2(ZONES.village.x - LANDMARKS.village.x, ZONES.village.z - LANDMARKS.village.z);
  scene.add(tower);
  colliders.push({ x: LANDMARKS.village.x, z: LANDMARKS.village.z, r: 1.8 });

  // the Owl glade: the owl's tree with its hollow, blue fireflies round it
  const owlTree = new THREE.Group();
  owlTree.add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 7, 8).translate(0, 3.5, 0), mat('#6b4c34')));
  owlTree.add(new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 0).translate(0, 8.5, 0), mat('#3f7a55')));
  const hollow = new THREE.Mesh(new THREE.CircleGeometry(0.35, 12), mat('#20140c'));
  // on the bark, on the side of the hollow's leaf (HOLLOW, where she walks up): 2 m out from the trunk it hung in the air
  // over Mudrena's steps, on the place of the task (2026-12-04)
  const toHollow = new THREE.Vector3(HOLLOW.x - OWL_TREE.x, 0, HOLLOW.z - OWL_TREE.z).setLength(HOLLOW_ON_BARK);
  hollow.position.set(toHollow.x, 1.3, toHollow.z); hollow.lookAt(toHollow.clone().multiplyScalar(3).setY(1.3));
  owlTree.add(hollow);
  owlTree.position.set(OWL_TREE.x, height(OWL_TREE.x, OWL_TREE.z), OWL_TREE.z);
  owlTree.name = 'landmark-owl';
  owlTree.traverse((o) => { o.castShadow = true; });
  scene.add(owlTree);
  colliders.push({ x: OWL_TREE.x, z: OWL_TREE.z, r: 1 });
  // its blue fireflies are with the forest's others (./fireflies.ts)

  // the maze (WORLD-14): its hedges and stones are the task's own (src/worlds/forest/maze.ts)

  // the stream: a ribbon of water over its bed, and a bridge where a path crosses it
  const pts = STREAM.map((p) => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(pts), n = 160, pos: number[] = [], idx: number[] = [], across: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n), d = curve.getTangent(i / n), side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(STREAM_HALF + 0.3);
    pos.push(p.x + side.x, WATER_Y, p.z + side.z, p.x - side.x, WATER_Y, p.z - side.z);
    across.push(1, -1);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); water.setIndex(idx); water.computeVertexNormals();
  water.setAttribute('aAcross', new THREE.Float32BufferAttribute(across, 1));
  const waterMat = mat('#7cc6dc', { transparent: true, opacity: 0.8, roughness: 0.3, flatShading: false, side: THREE.DoubleSide });
  if (isWinter()) streamIce(waterMat);
  const stream = new THREE.Mesh(water, waterMat);
  stream.name = 'stream'; stream.receiveShadow = true;
  scene.add(stream);
  // the bridges are Kenney's, with the other things of the forest (./decor.ts)

  // the arch of stones at the way into the maze (the central glade's is the hub's arch: ./hub-way.ts)
  const archGeo = [new THREE.BoxGeometry(0.5, 2.8, 0.5).translate(-1.3, 1.4, 0), new THREE.BoxGeometry(0.5, 2.8, 0.5).translate(1.3, 1.4, 0), new THREE.BoxGeometry(3.3, 0.45, 0.6).translate(0, 3, 0)];
  for (const [p, yaw, name] of [[LANDMARKS.maze, Math.PI / 2, 'landmark-maze']] as const) {
    const arch = new THREE.Group();
    arch.name = name;
    for (const gm of archGeo) { const m = new THREE.Mesh(gm, mat('#9b968c')); m.castShadow = true; arch.add(m); }
    arch.position.set(p.x, height(p.x, p.z), p.z); arch.rotation.y = yaw;
    scene.add(arch);
    for (const sx of [-1.3, 1.3]) colliders.push({ x: p.x + Math.cos(yaw) * sx, z: p.z - Math.sin(yaw) * sx, r: 0.4 });
  }

  // the talking tree, Old Ash, by the stream: its face, its moss beard and its branches one mesh (./ash.ts)
  // the oldest tree but the Oak: over the forest, so it is seen across the grove (WORLD-10)
  const ash = new THREE.Mesh(ashGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
  ash.position.set(ZONES.ash.x, height(ZONES.ash.x, ZONES.ash.z), ZONES.ash.z - 2.6);
  ash.name = 'landmark-ash';
  ash.castShadow = true;
  scene.add(ash);
  colliders.push({ x: ash.position.x, z: ash.position.z, r: 1.6 });

  // the Old Oak, the landmark of the map, and the altar of the finale before it
  const oak = new THREE.Group();
  oak.add(new THREE.Mesh(new THREE.CylinderGeometry(OAK.trunkR * 0.75, OAK.trunkR, OAK.trunkH, 10).translate(0, OAK.trunkH / 2, 0), mat('#6e5034')));
  // a crown of its own colour, golden green: from anywhere the Oak is the landmark (WORLD-10)
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(OAK.crownR, 1), mat('#a5c94f', { emissive: '#4d6a1a', emissiveIntensity: 0.25 }));
  crown.position.y = OAK.crownY; crown.scale.y = 0.8;
  crown.name = 'oak-crown';
  oak.add(crown);
  oak.position.set(ZONES.oak.x, height(ZONES.oak.x, ZONES.oak.z), ZONES.oak.z);
  oak.name = 'landmark-oak';
  oak.traverse((o) => { o.castShadow = true; });
  scene.add(oak);
  colliders.push({ x: ZONES.oak.x, z: ZONES.oak.z, r: OAK.trunkR + 0.3 });
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.2, 16), mat('#c9e8c0', { emissive: '#6fd06a', emissiveIntensity: 0.4 }));
  altar.position.set(ALTAR.x, height(ALTAR.x, ALTAR.z) + 0.1, ALTAR.z);
  altar.name = 'altar';
  scene.add(altar);
  return { trees, oak, stream, shadows };
}
