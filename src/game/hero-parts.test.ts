import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import PARTS from '../../tools/hero/parts.json';
import { OWN_PARTS, partsOf, showParts, shownBox, type PartRow } from './hero';
import { DRESSES, HAIRDOS } from './wardrobe';

/** Three triangles: one of the body (part 0), one of a dress (10), one of a tall hairdo (30). */
function geometry() {
  const g = new THREE.BufferGeometry();
  const y = [0, 0, 1, 0, 0, 1, 0, 0, 3];
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 9 }, (_, i) => [i % 3, y[i], 0]).flat(), 3));
  g.setAttribute('_part', new THREE.Float32BufferAttribute([0, 0, 0, 10, 10, 10, 30, 30, 30], 1));
  g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  return g;
}

describe('the new heroine\'s parts (tools/hero/parts.py)', () => {
  it('draws the parts asked for, keeps the whole index for the next swap', () => {
    const g = geometry();
    showParts(g, OWN_PARTS);
    expect(Array.from(g.index!.array)).toEqual([0, 1, 2]);
    showParts(g, [0, 30]);
    expect(Array.from(g.index!.array)).toEqual([0, 1, 2, 6, 7, 8]);
    expect(Array.from(g.userData.allIndex as ArrayLike<number>)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('leaves a mesh without _part as it is', () => {
    const g = geometry(); g.deleteAttribute('_part');
    showParts(g, OWN_PARTS);
    expect(g.index!.count).toBe(9);
  });

  it('measures her height on the drawn parts only (the tall hairdo is hidden)', () => {
    const g = geometry();
    showParts(g, OWN_PARTS);
    const bone = new THREE.Bone();
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(36).fill(0), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [1, 0, 0, 0]).flat(), 4));
    const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial());
    mesh.add(bone); mesh.bind(new THREE.Skeleton([bone]));
    mesh.updateMatrixWorld(true);
    mesh.computeBoundingBox();
    expect(mesh.boundingBox!.max.y).toBeCloseTo(3);
    shownBox(mesh);
    expect(mesh.boundingBox!.max.y).toBeCloseTo(1);
  });
});

describe('the parts of an outfit', () => {
  const table: PartRow[] = [{ part: 0, id: 'body' }, { part: 1, id: 'own-hair' }, { part: 2, id: 'own-dress' }, { part: 3, id: 'scalp' },
    ...PARTS.dresses.map((d, i) => ({ part: 10 + i, id: d.id })), ...PARTS.hair.map((h, i) => ({ part: 30 + i, id: h.id }))];

  it('her own dress and hair by default; another hairdo comes with the scalp', () => {
    expect(partsOf(table, { cut: 'cut-own', hairdo: 'hair-own' })).toEqual(OWN_PARTS);
    expect(partsOf(table, { cut: 'cut-mint', hairdo: 'hair-own' })).toEqual([0, 1, 11]);
    expect(partsOf(table, { cut: 'cut-own', hairdo: 'hair-braids' })).toEqual([0, 2, 3, 31]);
    expect(partsOf(table, { cut: 'cut-vyshyvanka', hairdo: 'hair-chestnut-bob' })).toEqual([0, 3, 16, 35]);
  });

  it('finds every dress and hairdo of the wardrobe in the table; a model without one wears her own', () => {
    for (const cut of DRESSES) expect(partsOf(table, { cut, hairdo: 'hair-own' }).length).toBe(3);
    for (const hairdo of HAIRDOS.slice(1)) expect(partsOf(table, { cut: 'cut-own', hairdo })).toContain(3);
    expect(partsOf(table.slice(0, 4), { cut: 'cut-mint', hairdo: 'hair-buns' })).toEqual(OWN_PARTS);
  });
});
