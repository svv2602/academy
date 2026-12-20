import * as THREE from 'three';
import { texturedParts, type Part } from '../../../core/assets';
import { instancedParts, type Placement } from '../../../core/instancing';
import { LANDS, type Place } from '../layout';
import { scatter, type Put } from './places';
import { free } from './more';

/** Places off the finds, the mysterious stars and the finds of the day too (./more.ts free). */
const keepFree = (ps: Put[]): Put[] => ps.filter((p) => free(p.x, p.z, 0.3));

/**
 * The trees, bushes, small plants and stones of the reserve: the first world's kit (the core's files, nothing more is
 * downloaded), one pack of instances a kind.
 */
export async function loadFlora(): Promise<Flora> {
  const N = (n: string, h: number, normals: 'up' | 'sphere' | 'model' = 'model') => texturedParts('nature2/' + n, h, normals);
  const [tree, fir, oak, bush, fern, mushroom, rock, grass, flower] = await Promise.all([
    N('CommonTree3', 5.2, 'sphere'), N('Pine5', 6, 'sphere'), N('CommonTree1', 10, 'sphere'), N('BushCommon', 1.1, 'sphere'),
    N('Fern1', 0.6, 'up'), N('MushroomCommon', 0.4), N('RockMedium1', 0.8), N('GrassWispyShort', 0.55, 'up'), N('Flower3Group', 0.55, 'up'),
  ]);
  return { tree, fir, oak, bush, fern, mushroom, rock, grass, flower };
}
export type Flora = Record<'tree' | 'fir' | 'oak' | 'bush' | 'fern' | 'mushroom' | 'rock' | 'grass' | 'flower', Part[]>;

const flat = () => 0;

/** The forest's trees, by the places given (trunks already blocked by the caller). */
export function plantTrees(scene: THREE.Scene, flora: Flora, trees: readonly Put[]): void {
  instancedParts(scene, flat, flora.tree, trees.filter((_, i) => i % 2 === 1), 0.004, true, 'one');
  instancedParts(scene, flat, flora.fir, trees.filter((_, i) => i % 2 === 0), 0.003, true, 'one');
}

/** The big oak of the forest, its landmark: a group of its own named for the measurements. */
export function plantOak(scene: THREE.Scene, flora: Flora, x: number, z: number, name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  for (const p of flora.oak) {
    const m = new THREE.Mesh(p.geo, new THREE.MeshStandardMaterial({
      map: p.map, alphaTest: p.cutout ? 0.5 : 0, side: p.cutout ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.9,
    }));
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

/** The small things scattered over the lands, off the paths and off the places of the deeds. */
export function scatterFlora(scene: THREE.Scene, flora: Flora): void {
  const { forest, steppe, shore, desert, polar, yard } = LANDS;
  const at = (...lists: Put[][]): Placement[] => lists.flat();
  const put = (parts: Part[], items: Placement[], sway = 0, shadow = false) => instancedParts(scene, flat, parts, items, sway, shadow, 'one');
  const between = scatter(71, 26, yard, 50, 17, 2);     // the grass between the lands
  // the second pass (2026-12-20, ./more.ts): the grass between the lands and the lands themselves fuller, in the same packs
  const ring = keepFree(scatter(171, 90, yard, 50, 17, 1)), more = (seed: number, n: number, l: Place, maxR: number, minR: number, m = 0.3) => keepFree(scatter(seed, n, l, maxR, minR, m));
  put(flora.bush, at(scatter(61, 11, forest, 16, 9, 0.8), between.slice(0, 10), scatter(62, 5, yard, 11.6, 9.5, 0.6), ring.slice(75), more(177, 6, forest, 14, 7, 0.8)), 0.02);
  put(flora.fern, at(scatter(63, 26, forest, 13, 2), more(178, 14, forest, 14, 3)), 0.2);
  put(flora.mushroom, at(scatter(64, 9, forest, 12, 3), more(179, 12, forest, 13, 3)));
  put(flora.rock, at(scatter(65, 5, forest, 14, 8, 1), scatter(66, 4, steppe, 14, 8, 1), scatter(67, 6, shore, 14, 7, 1),
    scatter(68, 7, desert, 13, 6, 1), between.slice(10, 16), more(180, 6, desert, 13, 5, 1), more(181, 6, polar, 13, 5, 1)), 0, true);
  put(flora.grass, at(scatter(72, 30, steppe, 14, 2), scatter(73, 16, shore, 14, 9), scatter(74, 16, yard, 11.5, 7), between.slice(16),
    scatter(75, 40, yard, 48, 15, 1), ring.slice(0, 34), more(172, 18, forest, 14, 3), more(173, 18, steppe, 14, 3), more(174, 14, shore, 13, 4)), 0.5);
  put(flora.flower, at(scatter(76, 7, yard, 11, 6), scatter(77, 8, steppe, 13, 3), scatter(78, 6, forest, 14, 6), ring.slice(50, 75),
    more(175, 10, forest, 13, 4), more(176, 8, shore, 12, 5)), 0.4);
}
