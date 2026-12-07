import { describe, expect, it } from 'vitest';
import { NEAR_LEAFY, NEAR_R, NEAR_SPRUCE, TREE_KINDS, nearKind, nearOf, placeTrees } from './scenery';
import { footGeometry, footVariant } from './tree-feet';

describe('the near trees of the forest', () => {
  const { trees } = placeTrees();

  it('keeps the spruces a third of the trees, as the flat ones (i % 3 = 0)', () => {
    trees.forEach((_, i) => expect(nearKind(i).spruce).toBe(i % 3 === 0));
  });

  it('uses every near kind, none for most of its trees', () => {
    const count = (spruce: boolean, n: number) => Array.from({ length: n }, (_, k) => trees.filter((_, i) => { const t = nearKind(i); return t.spruce === spruce && t.k === k; }).length);
    const leafy = count(false, NEAR_LEAFY.length), spruce = count(true, NEAR_SPRUCE.length);
    for (const n of [...leafy, ...spruce]) expect(n).toBeGreaterThan(0);
    const all = leafy.reduce((a, b) => a + b, 0);
    for (const n of leafy) expect(n / all).toBeLessThan(0.6);
  });

  it('stands each near tree as high as the flat one it replaces (the robins sit on a crown 7 m high)', () => {
    for (const [, h] of NEAR_LEAFY) expect(h).toBe(TREE_KINDS[0][1]);
    for (const [, h] of NEAR_SPRUCE) expect(h).toBe(TREE_KINDS[1][1]);
  });

  it('keeps a foot (roots, moss, mushrooms) light and coloured, its two variants on both kinds of trees', () => {
    for (const m of [false, true]) {
      const g = footGeometry(m), tris = g.getAttribute('position').count / 3;
      // some 30 trees near her: a foot is a tenth of a near tree's triangles or less
      expect(tris).toBeLessThan(m ? 400 : 300);
      expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count);
    }
    expect(new Set(trees.map((_, i) => footVariant(i))).size).toBe(2);
  });

  it('finds the trees within NEAR_R of her and only them', () => {
    const p = trees[0], near = nearOf(trees, p.x, p.z);
    expect(near).toContain(0);
    trees.forEach((t, i) => expect(near.includes(i)).toBe(Math.hypot(t.x - p.x, t.z - p.z) < NEAR_R));
  });
});
