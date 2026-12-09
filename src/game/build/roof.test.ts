import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { emptyGrid, put, type Grid } from './grid';
import { EAVES, PITCH, insideOf, pendingRoofsOf, roofEdges, roofGeometry, roofTopAt, roofsOf } from './roof';
import { emptyEdges, putEdge, type Edges } from './edges';

/** Builds the walls of `rows` ('#' a wall, 'D' a door, 'w' a window, '.' nothing; a row a z), `high` of them a column. */
function plot(rows: string[], high = 1): Grid {
  const g = emptyGrid(8, 8, 3);
  rows.forEach((row, z) => [...row].forEach((ch, x) => {
    for (let f = 0; f < high; f++) if (ch !== '.') put(g, x, z, ch === '#' ? 'wall' : ch === 'D' ? (f ? 'wall' : 'door') : 'wall_window');
  }));
  return g;
}

describe('the roof of one button', () => {
  it('a house of four walls and a door: one roof over its rectangle, the ridge along the longer side, at its height', () => {
    const g = plot(['#####', '#...#', '##D##'], 2);
    expect(roofsOf(g)).toEqual([{ x0: 0, z0: 0, x1: 4, z1: 2, y: 2, along: 'x' }]);
  });
  it('no room, no roof: a lone wall, a row, an L, a U, a block of walls with nothing inside (the report of 2026-12-09)', () => {
    for (const rows of [['#'], ['#####'], ['#....', '#....', '#....', '#####'], ['#...#', '#...#', '##D##'], ['##', '##'], ['###', '###', '###']]) {
      expect(roofsOf(plot(rows)), rows.join('/')).toEqual([]);
    }
    // the U closed by its fourth side: now a room
    expect(roofsOf(plot(['#####', '#...#', '#...#', '##D##']))).toHaveLength(1);
  });
  it('what is inside: the cells shut in on every side by walls, windows and doors - a fence, a path or a gap lets the ground in', () => {
    const closed = insideOf(plot(['###', '#.#', '###']));
    expect(closed.filter(Boolean)).toHaveLength(1);
    expect(closed[1 + 1 * 8]).toBe(true);
    const gap = plot(['###', '#..', '###']);
    expect(insideOf(gap).some(Boolean)).toBe(false);
    const fenced = plot(['###', '#.#', '###']);
    fenced.cols[2 + 1 * 8] = []; put(fenced, 2, 1, 'fence');
    expect(insideOf(fenced).some(Boolean)).toBe(false);
    expect(roofsOf(fenced)).toEqual([]);
    // a corner of two walls only touching at a corner still shuts in (she cannot pass between them)
    expect(insideOf(plot(['.#.', '#.#', '.#.'])).filter(Boolean)).toHaveLength(1);
  });
  it('a room by the edge of the plot is a room; things inside it (a bed, a table, a floor) keep it one', () => {
    const g = plot(['###', '#.#', '###']);
    put(g, 1, 1, 'floor'); put(g, 1, 1, 'table');
    expect(roofsOf(g)).toEqual([{ x0: 0, z0: 0, x1: 2, z1: 2, y: 1, along: 'x' }]);
  });
  it('two rooms with a wall between: one roof over both; two houses apart: two roofs; a wall sticking out stays out', () => {
    expect(roofsOf(plot(['#####', '#.#.#', '#####']))).toEqual([{ x0: 0, z0: 0, x1: 4, z1: 2, y: 1, along: 'x' }]);
    const apart = plot(['###.###', '#.#.#.#', '###.###']);
    expect(roofsOf(apart).map((r) => [r.x0, r.x1])).toEqual([[0, 2], [4, 6]]);
    const tail = plot(['###', '#.#', '#####']);
    expect(roofsOf(tail)).toEqual([{ x0: 0, z0: 0, x1: 2, z1: 2, y: 1, along: 'x' }]);
    const yard = emptyGrid(8, 8, 3);
    for (const k of ['fence', 'lamp', 'path', 'floor', 'flowerbed']) put(yard, 0, 0, k);
    expect(roofsOf(yard)).toEqual([]);
  });
  it('a taller wall lifts the roof of its room: the height of its highest wall', () => {
    const g = plot(['###', '#.#', '###']);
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
    const tall = plot(['###', '#.#', '#.#', '#.#', '###']);
    const along = roofGeometry(roofsOf(tall)[0], tall);
    const b2 = new THREE.Box3().setFromBufferAttribute(along.getAttribute('position') as THREE.BufferAttribute);
    expect(roofsOf(tall)[0].along).toBe('z');
    expect(b2.max.z - b2.min.z).toBeGreaterThan(b2.max.x - b2.min.x);
  });
});

describe('the roofs still to come and their edges', () => {
  it('walls that shut nothing in are a roof to come over their rectangle; walls under a roof are not', () => {
    const g = plot(['###.##', '#.#...', '###...']);
    expect(roofsOf(g)).toHaveLength(1);
    expect(pendingRoofsOf(g)).toEqual([{ x0: 4, z0: 0, x1: 5, z1: 0, y: 1, along: 'x' }]);
    expect(pendingRoofsOf(plot(['#####', '#...#', '##D##']))).toEqual([]);
  });
  it('the edges of a roof: four eaves, the ridge, four slopes up to it - on the corners of its geometry', () => {
    const g = plot(['#####', '#...#', '##D##'], 2), r = roofsOf(g)[0];
    const edges = roofEdges(r, g);
    expect(edges).toHaveLength(9);
    const box = new THREE.Box3().setFromBufferAttribute(roofGeometry(r, g).getAttribute('position') as THREE.BufferAttribute);
    for (const p of edges.flat()) expect(box.containsPoint(new THREE.Vector3(...p).multiplyScalar(0.9999).add(box.getCenter(new THREE.Vector3()).multiplyScalar(0.0001))), String(p)).toBe(true);
    expect(Math.max(...edges.flat().map((p) => p[1]))).toBeCloseTo(box.max.y);
  });
});

describe('the height of a roof over a point', () => {
  it('the ridge in the middle, the eaves at the edge of the overhang, nothing beyond; across the ridge whichever way it runs', () => {
    const g = plot(['#####', '#...#', '##D##'], 2), r = roofsOf(g)[0];      // cells 0..4 x 0..2: x -4..1, z -4..-1; ridge along x
    const half = (3 + 2 * EAVES) / 2, zm = -2.5;
    expect(roofTopAt(r, g, -1.5, zm)).toBeCloseTo(2 + half * PITCH);
    expect(roofTopAt(r, g, -1.5, -4 - EAVES)).toBeCloseTo(2);
    expect(roofTopAt(r, g, -1.5, -1 + EAVES)).toBeCloseTo(2);
    expect(roofTopAt(r, g, -1.5, -4 - EAVES - 0.01)).toBeNull();
    expect(roofTopAt(r, g, 1 + EAVES + 0.01, zm)).toBeNull();
    // the same height all along the ridge
    expect(roofTopAt(r, g, -3.9, zm)).toBeCloseTo(roofTopAt(r, g, 0.9, zm)!);
    const tall = plot(['###', '#.#', '#.#', '#.#', '###']), t = roofsOf(tall)[0];   // ridge along z: across it is x
    expect(t.along).toBe('z');
    expect(roofTopAt(t, tall, -2.5, -2)).toBeCloseTo(1 + ((3 + 2 * EAVES) / 2) * PITCH);
    expect(roofTopAt(t, tall, -4 - EAVES, -2)).toBeCloseTo(1);
    // on its geometry: the highest point of the slopes is the ridge's
    const box = new THREE.Box3().setFromBufferAttribute(roofGeometry(r, g).getAttribute('position') as THREE.BufferAttribute);
    expect(roofTopAt(r, g, -1.5, zm)).toBeCloseTo(box.max.y);
  });
});

describe('rooms shut by the walls on the edges (./edges.ts)', () => {
  /** The edges round the cells x0..x1, z0..z1, every one a wall but the doors named `"x,i,j"` / `"z,i,j"`. */
  const ring = (x0: number, z0: number, x1: number, z1: number, doors: string[] = [], e: Edges = emptyEdges(8, 8, 3)) => {
    for (let z = z0; z <= z1; z++) for (const i of [x0, x1 + 1]) putEdge(e, 'x', i, z, doors.includes(`x,${i},${z}`) ? 'door' : 'wall');
    for (let x = x0; x <= x1; x++) for (const i of [z0, z1 + 1]) putEdge(e, 'z', i, x, doors.includes(`z,${i},${x}`) ? 'door' : 'wall');
    return e;
  };
  it('a room of four cells by its edges, a door among them: a roof on its edges, no cell more; its four cells inside', () => {
    const g = emptyGrid(8, 8, 3), e = ring(2, 2, 3, 3, ['z,2,2']);
    expect(insideOf(g, e).filter(Boolean)).toHaveLength(4);
    expect(roofsOf(g, e)).toEqual([{ x0: 2, z0: 2, x1: 3, z1: 3, y: 1, along: 'x' }]);
    expect(roofsOf(g)).toEqual([]);                                        // the cells alone: no room
  });
  it('a gap in the edges lets the ground in: no room, no roof - but a roof to come over its lines', () => {
    const g = emptyGrid(8, 8, 3), e = ring(2, 2, 3, 3);
    e.z[2 + 2 * 8].pop();                                                  // the near edge over the cell x 2 taken away
    expect(insideOf(g, e).some(Boolean)).toBe(false);
    expect(roofsOf(g, e)).toEqual([]);
    expect(pendingRoofsOf(g, [], e)).toEqual([{ x0: 2, z0: 2, x1: 3, z1: 3, y: 1, along: 'x' }]);
  });
  it('walls in cells and on edges together shut a room; the cell sides take their cells under the roof, the edge sides end on the edge', () => {
    const g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    // the cells x 2..3, z 2..3: walls in the cells of the row z 1 (its near side) and the column x 4 (its right side); edges on its far and left sides
    for (const x of [1, 2, 3, 4]) put(g, x, 1, 'wall');
    for (const z of [2, 3, 4]) put(g, 4, z, 'wall');
    for (const z of [2, 3]) putEdge(e, 'x', 2, z, 'wall');
    for (const x of [2, 3]) putEdge(e, 'z', 4, x, 'wall');
    expect(insideOf(g, e).filter(Boolean)).toHaveLength(4);
    expect(roofsOf(g, e)).toEqual([{ x0: 2, z0: 1, x1: 4, z1: 3, y: 1, along: 'x' }]);
  });
  it('the edge of the plot shut by walls on its outer edges: a room by the edge; a higher wall on an edge lifts its roof', () => {
    const g = emptyGrid(8, 8, 3), e = ring(0, 0, 1, 1);
    expect(insideOf(g, e).filter(Boolean)).toHaveLength(4);
    putEdge(e, 'x', 0, 0, 'wall'); putEdge(e, 'x', 0, 0, 'wall_window');
    expect(roofsOf(g, e)).toEqual([{ x0: 0, z0: 0, x1: 1, z1: 1, y: 3, along: 'x' }]);
  });
});
