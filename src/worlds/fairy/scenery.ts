import * as THREE from 'three';
import { staticGeo, texturedParts } from '../../core/assets';
import { fbm, mulberry32, vnoise } from '../../core/util';
import { SHOP_SIGN } from './layout';
import { OAKS, buildCollectProps, clearOfFinds } from './collect';
import { buildMushrooms } from './mushrooms';
import { clearOfNotes } from './notes';
import { QUESTS, SHRINE } from './quests';
import { CASTLE, CHEST, PATCH, POND, SPAWN, WATER_Y, WORLD_R, colliders, height, pathDist } from './terrain';
import { CASTLE_WALLS } from './layout';
import { instanced, instancedParts, type Placement } from '../../core/instancing';
import { SEE_THROUGH_NARROW, fadeAtCamera, propMaterial } from '../../core/materials';
import type { MagicCount, MagicGlow } from './magic';
import { buildRedFlowers } from './red-flowers';
import { grassTufts, type TuftLook } from '../../game/meadow/meadow';
import { isWinter, season } from '../../game/season';
import { FLOWER_FROST, markLeafCards } from '../../game/snow';
import { clearOfSnowman } from './winter-pack';
import { thinLight } from '../../game/thin-light';
import { rideRings } from './pond';
import { TULIPS, tulipGeo } from './tulips';
import { cornflowerGeo, daisyGeo } from './summer-flowers';
import { TREE_KIND, treeTrunks } from './drawing-place';
import { lamp } from '../../game/daytime';
import { mat } from '../../core/style';

/** How many more flowers (at the full density) the magic of the world grows over the drifts. */
export const MAGIC_FLOWERS = 120;

/** m: the height of the shop's signboard (its cap top) and the radius of its stem. */
export const SIGN_H = 2.1;
const SIGN_STEM = 0.25 * SIGN_H;

/** True where nothing should grow: paths, the pond, quest spots, buildings. */
export function reserved(x: number, z: number, margin: number) {
  if (pathDist(x, z) < 1.6 + margin) return true;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 1 + margin) return true;
  if (Math.hypot(x - CASTLE.x, z - CASTLE.z) < 15 + margin) return true;
  for (const p of [SPAWN, PATCH, CHEST, SHRINE, SHOP_SIGN, ...QUESTS]) if (Math.hypot(x - p.x, z - p.z) < 2.2 + margin) return true;
  return false;
}

// Detailed textured trees near the play area; cheap flat-colour ones for the distant forest ring.
/** How much of its colour the purple-leaved plant keeps (WORLD-10, the accents). */
export const PLANT_SATURATION = 0.3;
/** Which of the flowers of the meadow (`flowerKinds` of buildScenery) is the single pink one: the red flowers are made of it. */
const PINK_SINGLE = 2;
/** The kinds of the meadow's flowers that are tulips in the spring, and their colour (the pink one stays: Pip's red flowers are made of it). */
const SPRING_TULIPS: Partial<Record<number, string>> = { 1: TULIPS.lilac, 3: TULIPS.yellow };
/**
 * The kinds that are other flowers in the summer (./summer-flowers.ts; the customer 2026-12-12 «можно менять лето»): the group
 * - clumps of daisies, one of the two yellow ones - cornflowers; the other yellow one stays (the yellow by the path).
 */
const SUMMER_KINDS: Partial<Record<number, () => THREE.BufferGeometry>> = { 0: daisyGeo, 1: cornflowerGeo };

export const NEAR_TREES: readonly (readonly [string, number, number])[] = [
  ['CommonTree1', 8, 3], ['CommonTree2', 7.5, 3], ['CommonTree3', 6.5, 3], ['CommonTree4', 7, 3], ['CommonTree5', 6, 3],
  ['TwistedTree1', 7, 1], ['TwistedTree2', 6.5, 1], ['Pine5', 7.5, 2], ['Pine2', 9, 1],
];
/**
 * The trees of NEAR_TREES that are spruces (Pine5, Pine2): their needles share the kit's atlas with the leafy trees, so
 * they take a material of their own (instancedParts `kind`) and keep their green in the spring and the autumn (WORLD-31).
 */
export const SPRUCES: ReadonlySet<number> = new Set(NEAR_TREES.flatMap(([n], i) => (/^Pine/.test(n) ? [i] : [])));
/** How much of the spring's bloom and the autumn's colours the leafy under-growth takes (ferns, big leaves; src/game/snow.ts). */
export const UNDERGROWTH_LEAF = 0.5;
/** The tree of NEAR_TREES the acorns of the collections hang on (CommonTree1: a bare trunk under a high crown). */
const OAK = 0;
/** m: a tree of the acorns takes the place of the near tree of the valley within this of it. */
export const ACORN_SWAP = 20;
/**
 * The far ring: the kit's leafy trees simplified (tools/simplify.mjs, `_far`; under a half of their triangles), 64 m and
 * more from the play area and in the fog - the hub and the forest draw the kit's own near (docs/perf.md, 2026-11-22).
 * The spruce stays the kit's: no other model of the core takes it, the forest does (its trees are the core's).
 */
const FAR_TREES: readonly (readonly [string, number, Record<string, string>?])[] = [
  ['nature_pack/CommonTree_1_far', 7.5], ['nature_pack/CommonTree_2_far', 8], ['nature_pack/CommonTree_3_far', 6.5], ['nature_pack/PineTree_1', 8.5],
  ['nature_pack/CommonTree_4_far', 6.5, { Green: '#ffb7d5', DarkGreen: '#f794bd' }],
];

/** A tree as placed: where, its scale, its height in metres (the model's height times the scale), near or of the far ring. */
export interface TreeSpot { x: number; z: number; s: number; h: number; near: boolean; collide: boolean }

/**
 * Where the trees stand: the near textured ones around the play area, the far flat-colour ring, and the grove that hides
 * the chest. Pure - `rnd` is the scenery's randomness and is advanced exactly as before - so that a test can check the
 * tour's camera against the crowns (src/worlds/fairy/flyover-path.test.ts).
 */
export function placeTrees(rnd: () => number, density: number) {
  const weights = NEAR_TREES.map((d) => d[2]), wsum = weights.reduce((a, b) => a + b, 0);
  const nearItems: Placement[][] = NEAR_TREES.map(() => []), farItems: Placement[][] = FAR_TREES.map(() => []);
  const placed: TreeSpot[] = [];
  const itemOf = new Map<TreeSpot, Placement>(), kindOf = new Map<Placement, number>();
  let tries = 0;
  while (placed.length < 150 * density && tries++ < 6000) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (WORLD_R + 22);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const forest = fbm(x * 0.045 + 40, z * 0.045 + 13, 3);
    if (r <= WORLD_R - 22 && forest < 0.56) continue;
    if (reserved(x, z, 2.5) || placed.some((p) => Math.hypot(p.x - x, p.z - z) < 3.6)) continue;
    const item = { x, z, s: 0.85 + rnd() * 0.45, rot: rnd() * 6.28 };
    let h: number, near = r < 52;
    if (near) {
      let pick = rnd() * wsum, k = 0;
      while ((pick -= weights[k]) > 0) k++;
      nearItems[k].push(item); h = NEAR_TREES[k][1];
      kindOf.set(item, k);
    } else { const k = Math.floor(rnd() * FAR_TREES.length); farItems[k].push(item); h = FAR_TREES[k][1]; }
    placed.push({ x, z, s: item.s, h: h * item.s, near, collide: r < WORLD_R });
    itemOf.set(placed[placed.length - 1], item);
  }
  // The trees the acorns of the collections hang on (./collect.ts OAKS) are more trees of the valley: each takes the
  // place of the near tree nearest to it (within ACORN_SWAP m), so the valley draws as many trees as it did.
  const swapped: TreeSpot[] = [];
  for (const o of OAKS) {
    let best = -1, bd = ACORN_SWAP;
    placed.forEach((p, j) => { const d = Math.hypot(p.x - o.x, p.z - o.z); if (p.near && d < bd) { bd = d; best = j; } });
    if (best < 0) continue;
    const gone = itemOf.get(placed[best])!, k = kindOf.get(gone)!;
    nearItems[k].splice(nearItems[k].indexOf(gone), 1);
    swapped.push(...placed.splice(best, 1));
  }
  // A grove that hides the secret chest (not in `placed`: the under-growth hugs the trees of the loop only).
  const grove: TreeSpot[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 1.5 + 2.2, x = CHEST.x + Math.cos(a) * 4.4, z = CHEST.z + Math.sin(a) * 4.4;
    const item = { x, z, s: 0.95 + rnd() * 0.2, rot: rnd() * 6.28 };
    nearItems[i % 5].push(item);
    grove.push({ x, z, s: item.s, h: NEAR_TREES[i % 5][1] * item.s, near: true, collide: true });
  }
  // The tree of the drawing of the fairies (PLAY-50, ./drawing-place.ts): two trunks of the twisted kind, one tree forked
  // low, by the path. Added after all the rest and kept out of `placed`, with no chance drawn: the valley she knows - its
  // trees, the under-growth and the flowers scattered after them - stays where it was (the lead's word of 2026-12-04);
  // no tree of the valley stands within 3 m of it (./drawing.test.ts). Instances of a cell the kind has already; seen from
  // the tree that cell, culled before, is drawn: 304 -> 311 calls there (docs/12-gameplay.md PLAY-50).
  const k = NEAR_TREES.findIndex((d) => d[0] === TREE_KIND);
  const drawing: TreeSpot[] = treeTrunks().map((t) => {
    nearItems[k].push({ x: t.x, z: t.z, s: 1, rot: t.rot });
    return { x: t.x, z: t.z, s: 1, h: NEAR_TREES[k][1], near: true, collide: true };
  });
  return { nearItems, farItems, placed, grove, swapped, drawing };
}

/**
 * The first world's materials of its trees and flowers, apart from the other worlds' of the same models (they are kept
 * by their textures, src/core/instancing.ts): the light through them (../../game/thin-light.ts) is this world's.
 */
const OWN = 'fairy';
/** The light through every material of the cells; the cells. */
function shining<C extends { mesh: THREE.InstancedMesh }>(cells: C[]): C[] {
  for (const { mesh } of cells) for (const m of [mesh.material].flat()) thinLight(m);
  return cells;
}
/** The light through the leaf cards of the cells; not through their bark. */
function leavesLit(cells: { mesh: THREE.InstancedMesh }[]): void {
  for (const { mesh } of cells) for (const m of [mesh.material].flat()) if ((m as THREE.MeshStandardMaterial).alphaTest > 0) thinLight(m);
}

export async function buildScenery(scene: THREE.Scene, density: number) {
  const rnd = mulberry32(2024);
  // the far spruce keeps a material of its own: the far leafy trees' one takes the colours of the spring and the autumn
  const tree = propMaterial(0.0035), spruce = propMaterial(0.0035), solid = propMaterial(), castleMat = propMaterial();
  // The buildings (the fairy's house, the castle, the well, the gazebo; the stumps and the lilies) dissolve at the lens
  // and are looked through where they stand between the camera and her (src/core/materials.ts fadeAtCamera) - the
  // castle by a narrower window: a wide hole in it shows its empty inside and its far wall.
  solid.onBeforeCompile = (sh) => fadeAtCamera(sh);
  solid.customProgramCacheKey = () => 'solid|fade';
  castleMat.onBeforeCompile = (sh) => fadeAtCamera(sh, SEE_THROUGH_NARROW);
  castleMat.customProgramCacheKey = () => 'castle|fade';
  const N = (n: string, h: number, normals: 'model' | 'up' | 'sphere' = 'model') => texturedParts('nature2/' + n, h, normals);

  const [nearTrees, farGeos, rocks3, bushes, flowerKinds, smalls, tallGrass, mushSmall, pathStones, pebbles, mushGeo, stumpGeo, lilyGeo] = await Promise.all([
    Promise.all(NEAR_TREES.map(([n, h]) => N(n, h, 'sphere'))),
    Promise.all(FAR_TREES.map(([p, h, rc]) => staticGeo(p, h, rc))),
    Promise.all(['RockMedium1', 'RockMedium2', 'RockMedium3'].map((n) => N(n, 0.9))),
    Promise.all([N('BushCommon', 1.2, 'sphere'), N('BushCommonFlowers', 1.3, 'sphere')]),
    Promise.all([N('Flower3Group', 0.6, 'up'), N('Flower4Single', 0.5, 'up'), N('Flower3Single', 0.5, 'up'), N('Flower4Single', 0.42, 'up')]),
    Promise.all([N('Fern1', 0.6, 'up'), N('Clover1', 0.11, 'up'), N('Clover2', 0.12, 'up'), N('Plant1Big', 0.7, 'up'), N('Plant7Big', 0.5, 'up')]),
    Promise.all([N('GrassCommonTall', 0.75, 'up'), N('GrassWispyShort', 0.5, 'up')]),
    N('MushroomCommon', 0.35),
    Promise.all(['RockPathRoundSmall1', 'RockPathRoundSmall2', 'RockPathRoundSmall3'].map((n) => N(n, 0.09))),
    Promise.all(['PebbleRound1', 'PebbleRound2', 'PebbleRound3'].map((n) => N(n, 0.16))),
    staticGeo('extra/mush1', 1, { LightRed: '#ff6f91', White: '#fff6e8' }),
    staticGeo('nature_pack/TreeStump_Moss', 0.7),
    staticGeo('nature_pack/Lilypad', 0.12),
  ]);

  const { nearItems, farItems, placed, grove, swapped, drawing } = placeTrees(rnd, density);
  for (const t of [...placed, ...grove, ...drawing]) if (t.collide) colliders.push({ x: t.x, z: t.z, r: 0.6 });
  // the leaf cards of the leafy trees bloom in the spring and turn in the autumn (src/game/snow.ts markLeafCards)
  nearTrees.forEach((parts, i) => {
    const cells = instancedParts(scene, height, parts, nearItems[i], 0.0035, true, 0, 1, SPRUCES.has(i) ? 'spruce' : OWN);
    if (!SPRUCES.has(i)) { markLeafCards(cells); leavesLit(cells); }
  });
  tree.userData.leafy = true;
  farGeos.forEach((g, i) => instanced(scene, height, g, /PineTree/.test(FAR_TREES[i][0]) ? spruce : tree, farItems[i], false));
  // the trees the acorns of the collections hang on (PLAY-25, ./collect.ts), of the valley's own kind, in place of others
  // (placeTrees); their shadows are cast near her only (./index.ts OAK_SHADOW)
  const oaks = instancedParts(scene, height, nearTrees[OAK], OAKS.map((p, i) => ({ x: p.x, z: p.z, s: p.h / NEAR_TREES[OAK][1], rot: i * 2.3 })), 0.0035, true, 0, 1, OWN);
  leavesLit(oaks);
  for (const c of oaks) c.mesh.name = 'acorn-oak';
  markLeafCards(oaks);
  buildCollectProps(scene);
  buildMushrooms(scene);   // the springy mushrooms to the rock of the glade (./mushrooms.ts)

  const scatter = (n: number, margin: number, ok?: (x: number, z: number) => boolean, maxR = WORLD_R - 6, rand = rnd) => {
    const out: Placement[] = [];
    let t = 0;
    while (out.length < n && t++ < n * 30) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * maxR;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (reserved(x, z, margin) || (ok && !ok(x, z))) continue;
      out.push({ x, z, s: 0.7 + rand() * 0.7, rot: rand() * 6.28 });
    }
    return out;
  };
  const split = (items: Placement[], n: number) => Array.from({ length: n }, (_, i) => items.filter((_, j) => j % n === i));

  // nothing of chance stands on a find of the collections: filtered after, the chance of what follows is as it was -
  // and after the split into kinds, so every other rock or bush keeps its kind and its cell (filtered before, the
  // kinds shuffled over the cells: a few draw calls more on the phone from anywhere)
  // and none on Pip's notes and their bookmarks (./notes.ts), the same way
  // and in the winter none on the ground of the fox's snowman (./winter-pack.ts), the same way
  const winter = isWinter();
  const snowClear = (items: Placement[]) => (winter ? items.filter((r) => clearOfSnowman(r.x, r.z)) : items);
  const clear = (items: Placement[]) => snowClear(items.filter((r) => clearOfFinds(r.x, r.z) && clearOfNotes(r.x, r.z)));
  const rocks = split(scatter(40 * density, 1.5, undefined, 56), 3).map(clear);
  rocks.flat().forEach((r) => { if (r.s > 1.05) colliders.push({ x: r.x, z: r.z, r: r.s * 0.45 }); });
  rocks.forEach((it, i) => instancedParts(scene, height, rocks3[i], it, 0, true));
  // the bushes are leaves all over: the whole of them blooms and turns
  split(scatter(60 * density, 1.2, undefined, 56), 2).map(clear).forEach((it, i) => { for (const { mesh } of instancedParts(scene, height, bushes[i], it, 0.03, true, 0, 1, OWN)) for (const m of [mesh.material].flat()) { m.userData.leafy = true; thinLight(m); } });
  instanced(scene, height, stumpGeo, solid, scatter(8, 2).filter((s) => clearOfFinds(s.x, s.z) && clearOfNotes(s.x, s.z)), true);

  // Under-growth: ferns and big leaves hug the trees, clover carpets the open meadow.
  // (by the trees as placed, the ones the acorns' trees took the place of too: the chance of all that is scattered after
  // stays as it was - the under-growth and the grass in the cells they were in, not a few draw calls more)
  const nearTree = (x: number, z: number) => [...placed, ...swapped].some((p) => Math.hypot(p.x - x, p.z - z) < 4.5);
  // In the winter (WORLD-31 step 1) the clover is under the snow (scattered all the same: the chance of what follows
  // stays as it was) and the rest stands out of it frosted, half white (src/game/snow.ts).
  // in the spring and the autumn the ferns and the big leaves take the season's colours, a half of them (UNDERGROWTH_LEAF)
  const frost = (cells: { mesh: THREE.InstancedMesh }[]) => { for (const { mesh } of cells) mesh.userData.snowK = UNDERGROWTH_FROST; return cells; };
  const leafy = (cells: { mesh: THREE.InstancedMesh }[]) => { for (const { mesh } of cells) mesh.userData.leafK = UNDERGROWTH_LEAF; };
  split(scatter(110 * density, 0.4, nearTree, 56), 2).map(snowClear).forEach((it, i) => leafy(frost(shining(instancedParts(scene, height, smalls[i === 0 ? 0 : 3], it, 0.25, false, 46, 1, OWN)))));
  split(scatter(110 * density, 0.2, undefined, 50), 2).forEach((it, i) => { if (!winter) shining(instancedParts(scene, height, smalls[1 + i], it, 0, false, 40, 1, OWN)); });
  // its purple leaves were the loudest colour of the valley, louder than its stars and friends (WORLD-10): greyed to a third
  // in the winter under the snow, as the clover: flat on the ground, frosted it showed as grey ghosts of leaves
  // in the spring and the autumn it is gone as well: the season's pack takes its draw calls (WORLD-31 part b: the king's
  // point stood at its limit with the pack); since the summer has a pack of its own (2026-12-12) it is gone in every
  // season - scattered all the same, so the chance of what follows stays as it was
  snowClear(scatter(60 * density, 0.4, undefined, 56));
  split(scatter(160 * density, 0.5, (x, z) => vnoise(x * 0.2, z * 0.2) > 0.55, 56), 2).map(snowClear).forEach((it, i) => frost(instancedParts(scene, height, tallGrass[i], it, 0.6, false, 46)));
  instancedParts(scene, height, mushSmall, scatter(40 * density, 0.5, nearTree, 56), 0, false, 40);

  // Flowers grow in drifts of one kind each, plus the dense bed where the task butterflies live.
  const drift = (x: number, z: number) => fbm(x * 0.09 + 5, z * 0.09 + 77, 2) > 0.5;
  const flowers = scatter(230 * density, 0.2, drift, 58);
  const kindOf = (f: Placement) => Math.floor(vnoise(f.x * 0.11 + 3, f.z * 0.11) * 3.999);
  for (let i = 0; i < 22; i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 2.6;
    flowers.push({ x: PATCH.x + Math.cos(a) * r, z: PATCH.z + Math.sin(a) * r, s: 1.1 + rnd() * 0.5, rot: rnd() * 6.28 });
  }
  // The flowers the magic of the world grows (./magic.ts, WORLD-09): more of the same drifts, from a randomness of their
  // own (everything placed after them stays where it always was), drawn only as the magic comes back. Each cell keeps
  // the flowers of before at its front: with no magic it draws exactly them.
  const more = scatter(MAGIC_FLOWERS * density, 0.2, drift, 58, mulberry32(4242));
  // in the spring two of the kinds are tulips (`SPRING_TULIPS`, ./tulips.ts): one geometry each in place of the
  // kit's flower - the same places, the same cells, no draw call more
  // in the summer the group is daisies and one of the yellow ones cornflowers (`SUMMER_KINDS`, ./summer-flowers.ts)
  const ownGeo = season.now === 'spring' ? (k: number) => (SPRING_TULIPS[k] ? tulipGeo(SPRING_TULIPS[k]) : null)
    : season.now === 'summer' ? (k: number) => SUMMER_KINDS[k]?.() ?? null : () => null;
  const ownMat = season.now === 'spring' || season.now === 'summer' ? propMaterial(0.45) : null;
  if (ownMat) thinLight(ownMat);
  flowerKinds.forEach((parts, k) => {
    const base = flowers.filter((f) => kindOf(f) === k), items = [...base, ...more.filter((f) => kindOf(f) === k)];
    const own = ownMat && ownGeo(k);
    for (const { mesh, idx } of own ? instanced(scene, height, own, ownMat, items, false, undefined, undefined, 55) : shining(instancedParts(scene, height, parts, items, 0.45, false, 55, 1, OWN))) {
      const shown = idx.filter((i) => i < base.length).length;
      mesh.userData.magicCount = { base: shown, full: idx.length } satisfies MagicCount;
      mesh.userData.snowK = FLOWER_FROST;
      mesh.count = shown;
    }
  });
  // The red flowers of Pip's command (LEARN-23, ./en-places.ts, ./red-flowers.ts): three beds of the single pink flower
  // with its head tinted red - the only red of the meadow. Their places are fixed: nothing of chance is drawn for them.
  // in the winter no frost on them at all (src/game/snow.ts): the command asks for red, and the frost turns it pink
  for (const { mesh } of buildRedFlowers(scene, height, flowerKinds[PINK_SINGLE])) mesh.userData.snowK = 0;

  // Stepping stones along the path and pebbles on the pond shore.
  const stones: Placement[] = [], shore: Placement[] = [];
  for (let i = 0; i < 2200 && stones.length < 110 * density; i++) {
    const x = (rnd() - 0.5) * 60, z = (rnd() - 0.5) * 80 - 18, d = pathDist(x, z);
    if (d < 1.0 && Math.hypot(x - CASTLE.x, z - CASTLE.z) > 8) stones.push({ x, z, s: 0.7 + rnd() * 0.5, rot: rnd() * 6.28 });
  }
  for (let i = 0; i < 70; i++) {
    const a = rnd() * 6.28, r = POND.r + 0.4 + rnd() * 1.6;
    shore.push({ x: POND.x + Math.cos(a) * r, z: POND.z + Math.sin(a) * r, s: 0.8 + rnd() * 1.6, rot: rnd() * 6.28 });
  }
  split(stones, 3).forEach((it, i) => instancedParts(scene, height, pathStones[i], it, 0, false, 60));
  split(shore, 3).forEach((it, i) => instancedParts(scene, height, pebbles[i], it, 0, false, 50));

  // Giant fairy mushrooms in a few clusters.
  const mush: Placement[] = [];
  for (const [cx, cz] of [[-14, -6], [9, 6], [-20, -30], [24, 2], [-4, -36]] as const) {
    for (let i = 0; i < 4; i++) {
      const x = cx + (rnd() - 0.5) * 5, z = cz + (rnd() - 0.5) * 5;
      if (reserved(x, z, 1)) continue;
      const s = 0.5 + rnd() * rnd() * 2.6;
      mush.push({ x, z, s, rot: rnd() * 6.28 });
      if (s > 1.2) colliders.push({ x, z, r: 0.25 * s });
    }
  }
  const mushMat = propMaterial(0, { emissive: '#ff5f8f', emissiveIntensity: 0.12 });
  // a big mushroom at the lens or between the camera and the heroine dissolves, as the trees do
  mushMat.onBeforeCompile = (sh) => fadeAtCamera(sh);
  mushMat.customProgramCacheKey = () => 'mush|fade';
  mushMat.userData.magicGlow = { base: 0.12, full: 0.42 } satisfies MagicGlow;     // they glow brighter with the magic
  instanced(scene, height, mushGeo, mushMat, mush, true);

  // Lily pads float on the pond.
  const lilyMat = propMaterial();
  lilyMat.onBeforeCompile = (sh) => { rideRings(sh); fadeAtCamera(sh); };
  lilyMat.customProgramCacheKey = () => 'lily|ride|fade';
  thinLight(lilyMat);
  const lily = new THREE.InstancedMesh(lilyGeo, lilyMat, 9);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 6.28, r = 2 + rnd() * (POND.r - 4), s = 1.6 + rnd() * 1.6;
    m.makeRotationY(rnd() * 6.28).scale(new THREE.Vector3(s, 1, s)).setPosition(POND.x + Math.cos(a) * r, WATER_Y + 0.02, POND.z + Math.sin(a) * r);
    lily.setMatrixAt(i, m);
  }
  lily.renderOrder = 2;
  lily.name = 'lilies';   // the dragonflies of the summer hover over them (./dragonflies.ts)
  scene.add(lily);

  const [castleGeo, houseGeo, wellGeo, gazeboGeo] = await Promise.all([
    staticGeo('extra/castle2', 8.5, { Stone: '#e6c3e0', Stone_Light: '#fff1f8', Wood: '#8f6bd6', Main: '#ff5f9e' }),
    staticGeo('extra/fhouse', 7.5, { RoofTiles: '#e7669a', Plaster: '#fff3dc', Wood: '#9a6a4c', Wood_Light: '#b98560', Wood_Side: '#caa27a' }),
    staticGeo('medieval_village_pack/Well', 2.2),
    staticGeo('medieval_village_pack/Gazebo', 4, {}),
  ]);
  const place = (g: THREE.BufferGeometry, x: number, z: number, rot: number, r: number, m: THREE.Material = solid) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, height(x, z) - 0.1, z); mesh.rotation.y = rot;
    mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh);
    if (r) colliders.push({ x, z, r });
    return mesh;
  };
  place(castleGeo, CASTLE.x, CASTLE.z - 4, 0, 0, castleMat);
  colliders.push(...CASTLE_WALLS.map((c) => ({ ...c })));
  // the house's windows (the model's «Windows», a colour of its vertices) lifted out into a glow of their own, a lamp:
  // they light up at evening and night (../../game/daytime.ts; the lead's word 2026-12-09, +1 draw, no triangle more)
  const [walls, panes] = splitByColour(houseGeo, WINDOWS);
  const house = place(walls, -9.5, 2.5, 1.2, 3.2);
  const lit = new THREE.Mesh(panes, lamp(mat.own('glow', WINDOWS, WINDOW_GLOW, { emissive: '#ffcf6b' })));
  lit.name = 'house-windows';
  house.add(lit);
  place(wellGeo, -5, 7.5, 0.4, 1.2);
  place(gazeboGeo, 22.5, -8, 0, 0);
  // The shop's signboard (R10, R19): a giant fairy mushroom of the clusters, already loaded, at the spawn meadow; the
  // world (./index.ts) hangs the shop's badge over its cap and puts the action spot beside it.
  const sign = place(mushGeo, SHOP_SIGN.x, SHOP_SIGN.z, 0.6, SIGN_STEM);
  sign.scale.setScalar(SIGN_H); sign.material = mushMat;
  for (let i = 0; i < 6; i++) { // gazebo posts only: the child can walk in
    const a = (i / 6) * 6.28 + 0.52;
    colliders.push({ x: 22.5 + Math.cos(a) * 1.9, z: -8 + Math.sin(a) * 1.9, r: 0.2 });
  }
}

/** One draw call of wind-blown grass tufts around the meadow (../../game/meadow/meadow.ts), off the path and the pond. */
export function buildGrass(scene: THREE.Scene, count: number) {
  const winter = isWinter();
  const tufts = grassTufts(scene, winter ? Math.round(count * 0.4) : count, {
    ground: height, radius: 58, skip: (x, z) => pathDist(x, z) < 1.5 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1.2,
    // in the winter (WORLD-31 step 1) fewer of them stand out of the snow, short, in hoarfrost
    look: winter ? FROST : undefined,
  });
  for (const t of tufts) t.userData.noSnow = true; // the frost is in their own colours
  return tufts;
}

/** How much snow the ferns, the big leaves and the tall grass take in the winter: frosted, their shapes kept. */
const UNDERGROWTH_FROST = 0.5;

/** The tufts in the winter: dry grass out of the snow, grey-green to a frosted tip. */
export const FROST: TuftLook = { base: '#8a9e8c', tip: '#d3dcd4', height: [0.1, 0.12], hue: [0.3, 0.05], sat: 0.08, light: [0.88, 0.1] };

/** The colour the model's «Windows» takes (src/core/assets.ts STORYBOOK), and how much the panes glow by day. */
export const WINDOWS = '#ffe9a8', WINDOW_GLOW = 0.15;

/**
 * A baked geometry of vertex colours parted in two by the colour of its triangles: [the rest, those of `hex`]. Both share
 * the attributes of the one given (two indices over the same vertices); together they hold every triangle once.
 */
export function splitByColour(geo: THREE.BufferGeometry, hex: string): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const want = new THREE.Color(hex), col = geo.getAttribute('color'), n = geo.index ? geo.index.count : geo.getAttribute('position').count;
  const at = (i: number) => (geo.index ? geo.index.getX(i) : i);
  const near = (v: number) => Math.abs(col.getX(v) - want.r) < 1e-3 && Math.abs(col.getY(v) - want.g) < 1e-3 && Math.abs(col.getZ(v) - want.b) < 1e-3;
  const rest: number[] = [], picked: number[] = [];
  for (let t = 0; t < n; t += 3) (near(at(t)) ? picked : rest).push(at(t), at(t + 1), at(t + 2));
  const part = (idx: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
    g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  };
  return [part(rest), part(picked)];
}
