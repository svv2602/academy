import { describe, expect, it } from 'vitest';
import { EDGE_R, circlesOf, solidAt } from './collide';
import { emptyEdges, putEdge } from './edges';
import { emptyGrid, put } from './grid';

/** She (radius 0.4) may stand at p: no circle overlaps her - as the worlds' `resolve` pushes her out of one. */
const free = (circles: { x: number; z: number; r: number }[], p: { x: number; z: number }, r = 0.4) =>
  circles.every((c) => Math.hypot(c.x - p.x, c.z - p.z) >= c.r + r - 1e-9);

describe('what of the building keeps her out', () => {
  it('a wall, a fence, a lamp keep her out; a door with them, a floor, a path do not', () => {
    const g = emptyGrid(6, 6, 3);
    put(g, 0, 0, 'wall_blue'); put(g, 1, 0, 'floor'); put(g, 1, 0, 'wall');
    put(g, 2, 0, 'floor'); put(g, 2, 0, 'door'); put(g, 2, 0, 'wall');           // a wall over a door: the door still lets her in
    put(g, 3, 0, 'path'); put(g, 4, 0, 'flowerbed'); put(g, 5, 0, 'fence');
    expect([0, 1, 2, 3, 4, 5].map((x) => solidAt(g, x, 0))).toEqual([true, true, false, false, false, true]);
  });
  it('a row of walls leaves no gap; a door between two walls lets her through its middle', () => {
    const g = emptyGrid(6, 6, 3);
    for (const x of [0, 1, 3, 4]) put(g, x, 2, 'wall');
    put(g, 2, 2, 'door');
    const cs = circlesOf(g, { x: 0, z: 0 });
    // the middle of a cell is x - 3 + 0.5
    const mid = (x: number, z: number) => ({ x: x - 2.5, z: z - 2.5 });
    expect(free(cs, mid(2, 2))).toBe(true);                    // in the doorway
    expect(free(cs, mid(1, 2))).toBe(false);                   // in a wall
    expect(free(cs, { x: mid(0, 2).x + 0.5, z: mid(0, 2).z })).toBe(false);      // between two walls side by side
    expect(free(cs, mid(2, 1)) && free(cs, mid(2, 3))).toBe(true);              // before and behind the door
  });
  it('turned with the plot and moved to its place', () => {
    const g = emptyGrid(2, 2, 3);
    put(g, 1, 0, 'wall');
    const flat = circlesOf(g, { x: 10, z: -4 });
    const turned = circlesOf(g, { x: 10, z: -4 }, Math.PI / 2);
    // the cell (1, 0): its middle +0.5, -0.5 from the plot's; a quarter turn takes (x, z) to (z, -x)
    const mean = (cs: { x: number; z: number }[]) => ({ x: cs.reduce((a, c) => a + c.x, 0) / cs.length, z: cs.reduce((a, c) => a + c.z, 0) / cs.length });
    expect(mean(flat).x).toBeCloseTo(10.5); expect(mean(flat).z).toBeCloseTo(-4.5);
    expect(mean(turned).x).toBeCloseTo(10 - 0.5); expect(mean(turned).z).toBeCloseTo(-4 - 0.5);
    expect(flat).toHaveLength(4);
  });
});

describe('the walls on the edges keep her out by their line', () => {
  it('a wall or a window on an edge: five circles along its line, none across; a door on it: none, whatever stands with it', () => {
    const g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    putEdge(e, 'x', 4, 4, 'wall');                                  // the line x = 4 (0 m), over the cell z 4 (0..1 m)
    const c = circlesOf(g, { x: 0, z: 0 }, 0, undefined, e);
    expect(c).toHaveLength(5);
    for (const p of c) { expect(p.x).toBeCloseTo(0); expect(p.r).toBe(EDGE_R); }
    expect(c.map((p) => p.z).sort((a, b) => a - b)).toEqual([0.15, 0.325, 0.5, 0.675, 0.85].map((v) => expect.closeTo(v)));
    putEdge(e, 'x', 4, 4, 'door');
    expect(circlesOf(g, { x: 0, z: 0 }, 0, undefined, e)).toHaveLength(0);
    const w = emptyEdges(8, 8, 3);
    putEdge(w, 'z', 2, 3, 'wall_window');                            // the line z = 2 (-2 m) over the cell x 3 (-1..0 m)
    const cw = circlesOf(g, { x: 0, z: 0 }, 0, undefined, w);
    expect(cw.every((p) => Math.abs(p.z + 2) < 1e-9)).toBe(true);
    expect(cw.map((p) => p.x).sort((a, b) => a - b)[0]).toBeCloseTo(-0.85);
  });
  it('a door on an edge between two walls on the edges leaves her 1.1 m: she is 0.8 m wide', () => {
    const g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    putEdge(e, 'z', 4, 2, 'wall'); putEdge(e, 'z', 4, 3, 'door'); putEdge(e, 'z', 4, 4, 'wall');
    const xs = circlesOf(g, { x: 0, z: 0 }, 0, undefined, e).map((p) => p.x);
    const left = Math.max(...xs.filter((x) => x < -0.5)) + EDGE_R, right = Math.min(...xs.filter((x) => x > -0.5)) - EDGE_R;
    expect(right - left).toBeCloseTo(1.1);
  });
  it('a door at a corner, a wall across its end and a window beside it (de\'s room of 2026-12-09): she stands in its middle; a corner of two walls shuts', () => {
    const g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    putEdge(e, 'z', 3, 3, 'door'); putEdge(e, 'x', 3, 3, 'wall'); putEdge(e, 'z', 3, 4, 'wall_window');
    const c = circlesOf(g, { x: 0, z: 0 }, 0, undefined, e);
    expect(free(c, { x: 3.5 - 4, z: 3 - 4 })).toBe(true);                // the door's middle, as the walkthrough stands her
    // two walls at a corner: no gap between their end circles for anyone
    const k = emptyEdges(8, 8, 3);
    putEdge(k, 'x', 3, 3, 'wall'); putEdge(k, 'z', 3, 3, 'wall');
    const ck = circlesOf(g, { x: 0, z: 0 }, 0, undefined, k);
    const a = ck.filter((p) => Math.abs(p.x + 1) < 1e-9).sort((p, q) => p.z - q.z)[0], b = ck.filter((p) => Math.abs(p.z + 1) < 1e-9).sort((p, q) => p.x - q.x)[0];
    expect(Math.hypot(a.x - b.x, a.z - b.z) - 2 * EDGE_R).toBeLessThan(0.02);
  });
  it('the edges turn with the plot, as its cells do', () => {
    const g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    putEdge(e, 'x', 4, 4, 'wall');
    const turned = circlesOf(g, { x: 10, z: 5 }, Math.PI / 2, undefined, e);
    // x' = x cos + z sin, z' = -x sin + z cos: (0, z) -> (z, 0)
    for (const p of turned) expect(p.z).toBeCloseTo(5);
    expect(Math.min(...turned.map((p) => p.x))).toBeCloseTo(10.15);
  });
});
