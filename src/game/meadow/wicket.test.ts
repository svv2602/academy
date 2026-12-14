import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WICKET_BLOCKS, WICKET_FENCE, WICKET_W, buildWicket, wicketParts } from './wicket';

describe('the garden wicket', () => {
  it('is one mesh, its colliders turned with it', () => {
    const scene = new THREE.Group(), at: [number, number, number][] = [];
    const mesh = buildWicket(scene, 3, 4, Math.PI / 2, (x, z, r) => at.push([x, z, r]));
    expect(scene.children).toEqual([mesh]);
    expect(at).toHaveLength(WICKET_BLOCKS.length);
    // facing +x: across is -z, the way through +x
    for (const [i, [x, z]] of at.entries()) {
      expect(x).toBeCloseTo(3 + WICKET_BLOCKS[i][1]);
      expect(z).toBeCloseTo(4 - WICKET_BLOCKS[i][0]);
    }
  });

  it('leaves the way through it wide enough to walk', () => {
    // a walker of 0.4 m passes between the leaf and the right post
    const [leafX] = WICKET_BLOCKS[WICKET_BLOCKS.length - 1];
    expect(WICKET_W / 2 - 0.25 - (leafX + 0.18)).toBeGreaterThan(2 * 0.4);
  });

  it('stands on the ground, within its fences', () => {
    const box = new THREE.Box3(), one = new THREE.Box3();
    for (const g of wicketParts()) { g.computeBoundingBox(); box.union(one.copy(g.boundingBox!)); g.dispose(); }
    expect(box.min.y).toBeGreaterThanOrEqual(-0.02);
    expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(WICKET_W / 2 + WICKET_FENCE + 0.15);
    expect(box.min.z).toBeGreaterThan(-0.3);
  });
});
