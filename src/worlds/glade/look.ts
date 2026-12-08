import * as THREE from 'three';
import { cloudShade } from '../../game/cloud-shade';
import { staticGeo, texturedParts } from '../../core/assets';
import { instanced, instancedPack, instancedParts, type Placement } from '../../core/instancing';
import { fadeAtCamera, propMaterial } from '../../core/materials';
import { fbm, mulberry32, vnoise } from '../../core/util';
import { driftSpots } from '../../game/meadow/meadow';

/**
 * The look of «Моя галявина» (WORLD-29): the first world's, as the customer's answer 9 asked (its trees, flowers and
 * creatures, «он ей больше всего нравиться») - a round meadow in a ring of the first world's near trees, the far ring and
 * the hills behind them rising into the haze, so the edge of the place is never seen; bushes and ferns at the trees,
 * clover and flower drifts on the meadow, a few giant fairy mushrooms. The models are the core's (the first world's
 * kit): the place downloads none of its own. Each kind is one pack (`range: 'one'`): the place is small, cells would
 * only add draw calls.
 */

/** m: where the meadow ends and the ground starts rising into the hills; how far the ground reaches. */
export const HILLS_FROM = 24, GROUND_R = 95;

/** The ground: flat on the meadow, the hills round it - gentle at first, up to some 14 m at the edge of the haze. */
export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= HILLS_FROM) return 0;
  const k = Math.min(1, (r - HILLS_FROM) / 46);
  return k * k * (6 + 9 * fbm(x * 0.03 + 11, z * 0.03 + 3, 3));
}

/** The ground mesh: rings round the middle, raised by heightAt, a little darker and warmer up the hills. */
export function groundMesh(): THREE.Mesh {
  // a ring geometry of many rings (a circle has one): the hills stay round
  const rings = new THREE.RingGeometry(0.01, GROUND_R, 72, 26);
  const p = rings.getAttribute('position'), col: number[] = [];
  const meadow = new THREE.Color('#86c95f'), hill = new THREE.Color('#7bb85a'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i), h = heightAt(x, z);
    p.setZ(i, h);
    c.copy(meadow).lerp(hill, Math.min(1, h / 8)).offsetHSL(0, 0, (vnoise(x * 0.15, z * 0.15) - 0.5) * 0.05);
    col.push(c.r, c.g, c.b);
  }
  rings.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  rings.rotateX(-Math.PI / 2);
  rings.computeVertexNormals();
  const mesh = new THREE.Mesh(rings, cloudShade(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
  mesh.receiveShadow = true; mesh.name = 'glade-ground';
  return mesh;
}

/** The first world's near trees the place takes (src/worlds/fairy/scenery.ts NEAR_TREES): name, height m, weight. */
const NEAR: readonly (readonly [string, number, number])[] = [['CommonTree1', 8, 3], ['CommonTree2', 7.5, 3], ['CommonTree3', 6.5, 3], ['TwistedTree1', 7, 1]];
/** The far ring (the first world's, simplified models): in the haze over the hills. */
const FAR: readonly (readonly [string, number])[] = [['nature_pack/CommonTree_1_far', 7.5], ['nature_pack/CommonTree_2_far', 8], ['nature_pack/PineTree_1', 8.5]];

/** A tree as it stands: where, its scale and height (m), and whether it is of the near ring. */
export interface GladeTree { x: number; z: number; s: number; h: number; near: boolean }

/** Where nothing tall grows: the plot with a margin, the wicket and the way from it to the plot. */
export type Keep = (x: number, z: number, margin: number) => boolean;

/** The trees of the place: the near ring round the meadow (a few standing in at its edge), the far ring over the hills. Pure. */
export function placeTrees(keep: Keep, rnd: () => number = mulberry32(2029)) {
  const weights = NEAR.map((d) => d[2]), wsum = weights.reduce((a, b) => a + b, 0);
  // the trees on the meadow cast shadows; the ring's do not (one pack: the shadow pass would draw all of it)
  const inner: Placement[][] = NEAR.map(() => []), near: Placement[][] = NEAR.map(() => []), far: Placement[][] = FAR.map(() => []);
  const trees: GladeTree[] = [];
  const free = (x: number, z: number, d: number) => !trees.some((t) => Math.hypot(t.x - x, t.z - z) < d);
  const put = (x: number, z: number, nearRing: boolean) => {
    const it = { x, z, s: 0.85 + rnd() * 0.45, rot: rnd() * 6.28 };
    if (nearRing) {
      let pick = rnd() * wsum, k = 0;
      while ((pick -= weights[k]) > 0) k++;
      (Math.hypot(x, z) < HILLS_FROM - 2 ? inner : near)[k].push(it); trees.push({ x, z, s: it.s, h: NEAR[k][1] * it.s, near: true });
    } else {
      const k = Math.floor(rnd() * FAR.length);
      far[k].push(it); trees.push({ x, z, s: it.s, h: FAR[k][1] * it.s, near: false });
    }
  };
  // a few at the edge of the meadow, for shade and the birds: never on the plot, the wicket or the way between
  for (let t = 0; t < 400 && trees.length < 6; t++) {
    const a = rnd() * Math.PI * 2, r = 15 + rnd() * 5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!keep(x, z, 3) && free(x, z, 7)) put(x, z, true);
  }
  for (let t = 0; t < 3000 && trees.length < 36; t++) {
    const a = rnd() * Math.PI * 2, r = HILLS_FROM - 1 + rnd() * 13, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (free(x, z, 3.8)) put(x, z, true);
  }
  const ring = trees.length;
  for (let t = 0; t < 3000 && trees.length - ring < 60; t++) {
    const a = rnd() * Math.PI * 2, r = HILLS_FROM + 14 + rnd() * 40, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (free(x, z, 5)) put(x, z, false);
  }
  return { inner, near, far, trees };
}

/** Builds the look into the scene; `keep` - where nothing grows; `block` - a round obstacle for the walker. */
export async function buildLook(scene: THREE.Scene, keep: Keep, block: (x: number, z: number, r: number) => void, density: number) {
  const N = (n: string, h: number, normals: 'model' | 'up' | 'sphere' = 'model') => texturedParts('nature2/' + n, h, normals);
  const [nearTrees, farGeos, bushes, flowerKinds, smalls, tallGrass, rocks, mushGeo, stumpGeo] = await Promise.all([
    Promise.all(NEAR.map(([n, h]) => N(n, h, 'sphere'))),
    Promise.all(FAR.map(([p, h]) => staticGeo(p, h))),
    Promise.all([N('BushCommon', 1.2, 'sphere'), N('BushCommonFlowers', 1.3, 'sphere')]),
    Promise.all([N('Flower3Group', 0.6, 'up'), N('Flower4Single', 0.5, 'up'), N('Flower3Single', 0.5, 'up')]),
    Promise.all([N('Fern1', 0.6, 'up'), N('Clover1', 0.11, 'up'), N('Clover2', 0.12, 'up')]),
    N('GrassCommonTall', 0.75, 'up'),
    N('RockMedium1', 0.9),
    staticGeo('extra/mush1', 1, { LightRed: '#ff6f91', White: '#fff6e8' }),
    staticGeo('nature_pack/TreeStump_Moss', 0.7),
  ]);
  const rnd = mulberry32(2030);
  const { inner, near, far, trees } = placeTrees(keep);
  for (const t of trees) if (t.near && Math.hypot(t.x, t.z) < HILLS_FROM + 6) block(t.x, t.z, 0.6);
  nearTrees.forEach((parts, i) => {
    instancedParts(scene, heightAt, parts, inner[i], 0.0035, true, 'one');
    instancedParts(scene, heightAt, parts, near[i], 0.0035, false, 'one');
  });
  const farMat = propMaterial(0.0035);
  farGeos.forEach((g, i) => instancedPack(scene, heightAt, g, farMat, far[i], false));

  /** n places within `maxR` that `ok` likes, off what is kept (with `margin`). */
  const scatter = (n: number, margin: number, ok: (x: number, z: number) => boolean, maxR: number, minR = 0) => {
    const out: Placement[] = [];
    for (let t = 0; out.length < n && t < n * 30; t++) {
      const a = rnd() * Math.PI * 2, r = minR + Math.sqrt(rnd()) * (maxR - minR), x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (keep(x, z, margin) || !ok(x, z)) continue;
      out.push({ x, z, s: 0.7 + rnd() * 0.7, rot: rnd() * 6.28 });
    }
    return out;
  };
  const byTree = (x: number, z: number) => trees.some((t) => t.near && Math.hypot(t.x - x, t.z - z) < 4.5);
  const any = () => true;
  const split = (items: Placement[], n: number) => Array.from({ length: n }, (_, i) => items.filter((_, j) => j % n === i));

  // bushes at the trees and round the meadow's edge; ferns under the trees; clover and tall grass on the open meadow
  split(scatter(36 * density, 1.2, (x, z) => byTree(x, z) || Math.hypot(x, z) > HILLS_FROM - 4, HILLS_FROM + 10, 10), 2)
    .forEach((it, i) => instancedParts(scene, heightAt, bushes[i], it, 0.03, false, 'one'));
  instancedParts(scene, heightAt, smalls[0], scatter(40 * density, 0.4, byTree, HILLS_FROM + 10), 0.25, false, 'one');
  split(scatter(90 * density, 0.2, any, HILLS_FROM), 2).forEach((it, i) => instancedParts(scene, heightAt, smalls[1 + i], it, 0, false, 'one'));
  instancedParts(scene, heightAt, tallGrass, scatter(70 * density, 0.6, (x, z) => vnoise(x * 0.2, z * 0.2) > 0.55, HILLS_FROM + 6), 0.6, false, 'one');
  const stones = scatter(10, 1.5, (x, z) => Math.hypot(x, z) > 12, HILLS_FROM + 4);
  for (const r of stones) if (r.s > 1.05) block(r.x, r.z, r.s * 0.45);
  instancedParts(scene, heightAt, rocks, stones, 0, true, 'one');
  instanced(scene, heightAt, stumpGeo, propMaterial(), scatter(4, 2, (x, z) => Math.hypot(x, z) > 14, HILLS_FROM + 2), true);

  // flowers in drifts of one kind each, as in the first world (../../game/meadow/meadow.ts driftSpots)
  const flowers = driftSpots(150 * density, { radius: HILLS_FROM + 3, skip: (x, z) => keep(x, z, 0.3) }, rnd);
  const kindOf = (f: Placement) => Math.min(flowerKinds.length - 1, Math.floor(vnoise(f.x * 0.11 + 3, f.z * 0.11) * flowerKinds.length));
  flowerKinds.forEach((parts, k) => instancedParts(scene, heightAt, parts, flowers.filter((f) => kindOf(f) === k), 0.45, false, 'one'));

  // giant fairy mushrooms in two clusters at the edge, glowing a little as the first world's do
  const mush: Placement[] = [];
  for (const [cx, cz] of [[-15, 6], [14, -12]] as const) {
    for (let i = 0; i < 4; i++) {
      const x = cx + (rnd() - 0.5) * 4, z = cz + (rnd() - 0.5) * 4;
      if (keep(x, z, 1)) continue;
      const s = 0.5 + rnd() * rnd() * 2.4;
      mush.push({ x, z, s, rot: rnd() * 6.28 });
      if (s > 1.2) block(x, z, 0.25 * s);
    }
  }
  const mushMat = propMaterial(0, { emissive: '#ff5f8f', emissiveIntensity: 0.12 });
  mushMat.onBeforeCompile = (sh) => fadeAtCamera(sh);
  mushMat.customProgramCacheKey = () => 'mush|fade';
  instanced(scene, heightAt, mushGeo, mushMat, mush, true);

  /** Flower spots for the fairies: in the drifts on the open meadow, off the plot (they flit about one drift). */
  const fairySpots = driftSpots(8, { radius: HILLS_FROM - 4, skip: (x, z) => keep(x, z, 2) || Math.hypot(x, z) < 6 }, mulberry32(3))
    .map((p) => new THREE.Vector3(p.x, 0, p.z));
  return { trees, fairySpots };
}
