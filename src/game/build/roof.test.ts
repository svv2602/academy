import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { emptyGrid, put, type Grid } from './grid';
import { EAVES, roofGeometry, roofsOf, type Roof } from './roof';

/** Builds the walls of `rows` ('#' a wall, 'D' a door, 'w' a window, '.' nothing; a row a z), `high` of them a column. */
function plot(rows: string[], high = 1): Grid {
  const g = emptyGrid(8, 8, 3);
  rows.forEach((row, z) => [...row].forEach((ch, x) => {
    for (let f = 0; f < high; f++) if (ch !== '.') put(g, x, z, ch === '#' ? 'wall' : ch === 'D' ? (f ? 'wall' : 'door') : 'wall_window');
  }));
  return g;
}
const covers = (r: Roof, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

describe('the roof of one button', () => {
  it('a house of four walls and a door: one roof over its rectangle, the ridge along the longer side, at its height', () => {
    const g = plot(['#####', '#...#', '##D##'], 2);
    expect(roofsOf(g)).toEqual([{ x0: 0, z0: 0, x1: 4, z1: 2, y: 2, along: 'x' }]);
  });
  it('an L and a U: every wall under the roof - no hole at a corner', () => {
    for (const rows of [['#....', '#....', '#....', '#####'], ['#...#', '#...#', '##D##']]) {
      const g = plot(rows), [r] = roofsOf(g);
      expect(roofsOf(g)).toHaveLength(1);
      rows.forEach((row, z) => [...row].forEach((ch, x) => { if (ch !== '.') expect(covers(r, x, z), `${rows.join('/')} at ${x},${z}`).toBe(true); }));
    }
  });
  it('two houses apart: two roofs; a fence, a lamp, a path, a floor make no house', () => {
    const g = plot(['##..##', '##..##']);
    expect(roofsOf(g).map((r) => [r.x0, r.x1])).toEqual([[0, 1], [4, 5]]);
    const yard = emptyGrid(8, 8, 3);
    for (const k of ['fence', 'lamp', 'path', 'floor', 'flowerbed']) put(yard, 0, 0, k);
    expect(roofsOf(yard)).toEqual([]);
  });
  it('a taller column lifts the roof of its house: the height of its highest column', () => {
    const g = plot(['###']);
    put(g, 1, 0, 'wall'); put(g, 1, 0, 'wall_window');
    expect(roofsOf(g)[0].y).toBe(3);
  });
  it('its geometry: over the rectangle with the eaves, from its height up, the ridge along the longer side', () => {
    const g = plot(['#####', '#...#', '##D##'], 2);
    const geo = roofGeometry(roofsOf(g)[0], g);
    const box = new THREE.Box3().setFromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute);
    // cells 0..4 of 8: from -4 to +1 m, the eaves outside
    expect(box.min.x).toBeCloseTo(-4 - EAVES); expect(box.max.x).toBeCloseTo(1 + EAVES);
    expect(box.min.z).toBeCloseTo(-4 - EAVES); expect(box.max.z).toBeCloseTo(-1 + EAVES);
    expect(box.min.y).toBeCloseTo(2);
    expect(box.max.y).toBeGreaterThan(2.5);
    expect(geo.getAttribute('position').count).toBe(18);         // six triangles: two slopes of two, two gables
    const tall = plot(['##', '##', '##', '##']);
    const along = roofGeometry(roofsOf(tall)[0], tall);
    const b2 = new THREE.Box3().setFromBufferAttribute(along.getAttribute('position') as THREE.BufferAttribute);
    expect(roofsOf(tall)[0].along).toBe('z');
    expect(b2.max.z - b2.min.z).toBeGreaterThan(b2.max.x - b2.min.x);
  });
});
