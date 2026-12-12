/**
 * The hub's summer of its own (./summer-look.ts, ./tree-look.ts summerTone): the Tree in full green on every look with
 * its clumps kept, the sunflowers and the basket in the fir's place - one pack, one call, inside the fir's room.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildTreeLook, type TreeLoads, type TreeStage } from './tree-look';
import { HUB_SUMMER_BLOCK, buildHubSummer } from './summer-look';
import { FIR, FIR_BLOCK, firAt } from './winter-look';
import { enterSeason, ownSummer, summerThings } from '../../game/season';

/** A green crown of 600 triangles, as `crownOf` gives them: non-indexed, with normals and colours, 1 m in radius. */
function fakeCrown(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 20, 16).toNonIndexed();
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, i) => [0.4, 0.77, 0.32][i % 3]), 3));
  return g;
}
/** The mushroom of the meadow has 138 triangles; a cone of about as many stands in for it. */
const fakeMushroom = () => new THREE.ConeGeometry(0.5, 1, 23, 2).translate(0, 0.5, 0);
/** The mossy stump has 232 triangles, wood and moss: a cylinder of about as many, its top green. */
function fakeStump(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.6, 0.85, 0.8, 38, 2).translate(0, 0.4, 0), pos = g.getAttribute('position');
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: pos.count }, (_, i) => (pos.getY(i) > 0.75 ? [0.4, 0.77, 0.32] : [0.66, 0.46, 0.31])).flat(), 3));
  return g;
}
const loads = (): TreeLoads => ({ crowns: [fakeCrown(), fakeCrown(), fakeCrown(), fakeCrown()], mushroom: fakeMushroom(), stump: fakeStump(), bark: new THREE.Texture() });


/** The crown of a look: its mean colour and how many vertices. */
function crown(stage: TreeStage, summer: boolean) {
  const scene = new THREE.Scene();
  const look = buildTreeLook(scene, stage, loads(), () => {}, summer);
  let mesh: THREE.Mesh | null = null;
  look.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.Material).customProgramCacheKey?.() === 'tree-crown|fade') mesh = o as THREE.Mesh; });
  const col = (mesh as unknown as THREE.Mesh).geometry.getAttribute('color'), sum = [0, 0, 0];
  for (let k = 0; k < col.count; k++) { sum[0] += col.getX(k); sum[1] += col.getY(k); sum[2] += col.getZ(k); }
  const [r, g, b] = sum.map((v) => v / col.count);
  return { n: col.count, r, g, b, lum: r * 0.299 + g * 0.587 + b * 0.114 };
}

describe('the Tree in the hub\'s summer', () => {
  it('every look keeps its clumps, takes no grey, is at least as bright as the fourth and a deeper green', () => {
    const full = crown(4, false);
    for (const stage of [1, 2, 3, 4, 5] as const) {
      const was = crown(stage, false), now = crown(stage, true);
      expect(now.n, `look ${stage}`).toBe(was.n);
      expect(now.lum, `look ${stage}`).toBeGreaterThanOrEqual(Math.min(was.lum, full.lum) * 0.99);
      // greener than the look of before: more green against the red and the blue
      expect(now.g / (now.r + now.b), `look ${stage}`).toBeGreaterThan(was.g / (was.r + was.b));
    }
  });
});

describe('the sunflowers and the basket of the hub\'s summer', () => {
  it('one pack of no shadow and its own colours in the fir\'s place, its collider no bigger than the fir\'s', () => {
    const scene = new THREE.Scene(), blocks: [number, number, number][] = [];
    const pack = buildHubSummer(scene, (x, z, r) => blocks.push([x, z, r]));
    expect(scene.children).toEqual([pack]);
    expect(pack.name).toBe('hub-summer-pack');
    expect(pack.castShadow).toBe(false);
    expect(pack.userData.noSnow).toBe(true);
    expect(Array.isArray(pack.material)).toBe(false);
    expect(pack.geometry.getAttribute('position').count / 3).toBeLessThan(3000);
    const fir = firAt();
    expect(blocks).toEqual([[fir.x, fir.z, HUB_SUMMER_BLOCK]]);
    expect(HUB_SUMMER_BLOCK).toBeLessThanOrEqual(FIR_BLOCK);
    // every part within the fir's room (its radius): what the fir's place keeps clear keeps them clear too
    const pos = pack.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) expect(Math.hypot(pos.getX(i) - fir.x, pos.getZ(i) - fir.z)).toBeLessThan(FIR.r);
  });
});

describe('the hub in a season not made for it yet', () => {
  it('the spring and the autumn show its green crown, but no sunflowers - those only in the summer indeed (the lead 2026-12-12)', () => {
    const at = (month: number) => { enterSeason('hub', {} as never, new Date(2026, month, 10)); return [ownSummer(), summerThings()]; };
    expect([at(3), at(6), at(9), at(0)]).toEqual([[true, false], [true, true], [true, false], [false, false]]);
    enterSeason('', {} as never, new Date(2026, 6, 10));
  });
});
