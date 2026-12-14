/**
 * «Ланцюжок доміно» (./domino.ts): the chain read from the plot (each pushes the next its own way: a snake and a corner,
 * a gap ends it, a ring falls once round), the fall as a machine of states (in order, a hit apart, leaning on the next,
 * the last flat, up again in a wave), the record, the rule of the ground, the drawing at no draw call more.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { emptyGrid, put, type Grid } from './grid';
import {
  DOMINO, DOMINO_COLOURS, DOMINO_SIZE, FALL_S, FLAT, HIT_S, LEAN, RECORD_FROM, STAND_AFTER_S, chainBest, chainFrom, createRun, dominoGeometry, dominoes, guessChoices, guessOutcome,
  fallWay, heads, leanMatrix, markChain, noteOf, orderOf,
} from './domino';
import { createBuildView } from './render';
import { roleOf } from './pieces';
import { SOLID } from './collide';

const plot = (stones: [number, number, number][]): Grid => {
  const g = emptyGrid(8, 8, 3);
  for (const [x, z, rot] of stones) expect(put(g, x, z, DOMINO, rot)).toBe(true);
  return g;
};
const cells = (xs: { x: number; z: number }[]) => xs.map((s) => `${s.x},${s.z}`);

describe('the chain on the plot', () => {
  it('each falls its own way and pushes the domino in the next cell: a row, a corner, a gap ends it', () => {
    expect(fallWay(0)).toEqual([0, 1]); expect(fallWay(1)).toEqual([1, 0]); expect(fallWay(2)).toEqual([0, -1]); expect(fallWay(3)).toEqual([-1, 0]);
    // a row along +x, a corner up -z at (4,1), a gap after (4,0)... and one alone at (7,7)
    const g = plot([[1, 1, 1], [2, 1, 1], [3, 1, 1], [4, 1, 2], [4, 0, 2], [7, 7, 0]]);
    expect(cells(chainFrom(g, 1, 1))).toEqual(['1,1', '2,1', '3,1', '4,1', '4,0']);
    expect(cells(chainFrom(g, 3, 1))).toEqual(['3,1', '4,1', '4,0']);
    expect(cells(chainFrom(g, 7, 7))).toEqual(['7,7']);
    expect(chainFrom(g, 0, 0)).toEqual([]);
    expect(cells(heads(g))).toEqual(['1,1', '7,7']);
    const order = orderOf(g);
    expect(['1,1', '2,1', '3,1', '4,1', '4,0'].map((k) => order.get(k))).toEqual([0, 1, 2, 3, 4]);
  });
  it('a ring falls once round, its first in the plot\'s order heading it', () => {
    const g = plot([[2, 2, 1], [3, 2, 0], [3, 3, 3], [2, 3, 2]]);
    expect(heads(g).length).toBe(1);
    const h = heads(g)[0];
    expect(chainFrom(g, h.x, h.z).length).toBe(4);
  });
  it('on the ground only, nothing on it; in nobody\'s way', () => {
    const g = emptyGrid(4, 4, 3);
    expect(put(g, 0, 0, 'floor')).toBe(true);
    expect(put(g, 0, 0, DOMINO)).toBe(false);
    expect(put(g, 1, 1, DOMINO)).toBe(true);
    expect(put(g, 1, 1, 'floor')).toBe(false);
    expect(put(g, 1, 1, DOMINO)).toBe(false);
    expect(dominoes(g)).toEqual([{ x: 1, z: 1, rot: 0 }]);
    expect(SOLID).not.toContain(roleOf(DOMINO));
  });
});

describe('the fall', () => {
  const play = (n: number) => {
    const chain = Array.from({ length: n }, (_, i) => ({ x: i, z: 0, rot: 1 }));
    const run = createRun(chain), notes: number[] = [];
    let ended = -1;
    for (let k = 0; k < 2000 && run.phase !== 'over'; k++) {
      const r = run.step(1 / 60);
      notes.push(...r.fell);
      if (r.ended) ended = run.time;
      const a = Object.values(run.angles());
      for (const x of a) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(FLAT + 1e-9); }
      if (run.phase === 'down') {
        expect(a[n - 1]).toBeCloseTo(FLAT, 5);
        // each before the last leans on the next: more than at its hit, short of flat
        for (const x of a.slice(0, -1)) { expect(x).toBeGreaterThanOrEqual(LEAN - 1e-9); expect(x).toBeLessThan(FLAT); }
      }
    }
    return { run, notes, ended };
  };
  it('one after another, a hit apart, each with its note; the last flat; up again in a wave after a while', () => {
    const { run, notes, ended } = play(6);
    expect(notes).toEqual([0, 1, 2, 3, 4, 5]);
    run.started.forEach((t, i) => expect(t).toBeCloseTo(i * HIT_S, 1));
    expect(HIT_S).toBeGreaterThan(0.1); expect(HIT_S).toBeLessThan(FALL_S);
    expect(ended).toBeGreaterThan(5 * HIT_S);
    expect(run.phase).toBe('over');
    expect(run.time).toBeGreaterThan(ended + STAND_AFTER_S);
    for (const a of Object.values(run.angles())) expect(a).toBe(0);
  });
  it('a chain of one lies flat; none - over at once', () => {
    expect(play(1).ended).toBeGreaterThan(0);
    expect(createRun([]).phase).toBe('over');
  });
  it('the notes go up a pentatonic and round again', () => {
    expect(noteOf(0)).toBeCloseTo(523.25, 1);
    for (let i = 0; i < 9; i++) expect(noteOf(i + 1)).toBeGreaterThan(noteOf(i));
    expect(noteOf(10)).toBe(noteOf(0));
  });
});

describe('the record', () => {
  it('a new longest chain is kept; a record only from RECORD_FROM; a damaged field reads none', () => {
    const ws: Record<string, unknown> = { chain: 'broken' };
    expect(chainBest(ws)).toBe(0);
    expect(markChain(ws, RECORD_FROM - 1)).toBe(false);
    expect(chainBest(ws)).toBe(RECORD_FROM - 1);
    expect(markChain(ws, RECORD_FROM)).toBe(true);
    expect(markChain(ws, RECORD_FROM)).toBe(false);
    expect(markChain(ws, 3)).toBe(false);
    expect(ws.chain).toEqual({ best: RECORD_FROM });
  });
});

describe('the drawing', () => {
  it('in the batch of the worlds, coloured by its place in the chain; leaning turns its copy only, about its front foot', () => {
    const view = createBuildView({ w: 8, d: 8, h: 3 });
    const meshes = () => { let n = 0; view.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
    const before = meshes();
    view.update(plot([[1, 1, 1], [2, 1, 1], [3, 1, 1]]));
    expect(meshes()).toBe(before);
    expect(view.counts().domino).toBe(3);
    const batch = view.group.getObjectByName('build-world') as THREE.BatchedMesh;
    expect(batch.visible).toBe(true);
    const c = new THREE.Color();
    batch.getColorAt(0, c);
    expect(c.getHexString()).toBe(new THREE.Color(DOMINO_COLOURS[0]).getHexString());
    const m = new THREE.Matrix4(), standing = new THREE.Matrix4();
    batch.getMatrixAt(0, standing);
    view.tilt({ '1,1': Math.PI / 2 });
    batch.getMatrixAt(0, m);
    // its top (local 0, h, 0) now lies along its way (+x for turn 1), the foot it turned on where it was
    const top = new THREE.Vector3(0, DOMINO_SIZE.h, 0).applyMatrix4(m), was = new THREE.Vector3(0, DOMINO_SIZE.h, 0).applyMatrix4(standing);
    expect(top.y).toBeCloseTo(DOMINO_SIZE.d / 2, 2);
    expect(top.x - was.x).toBeGreaterThan(DOMINO_SIZE.h * 0.9);
    expect(leanMatrix(standing, 0).equals(standing)).toBe(true);
    view.tilt({});
    batch.getMatrixAt(0, m);
    expect(m.equals(standing)).toBe(true);
    view.dispose();
  });
  it('her height, few triangles', () => {
    const geo = dominoGeometry();
    geo.computeBoundingBox();
    expect(geo.boundingBox!.max.y).toBeCloseTo(DOMINO_SIZE.h, 2);
    expect(geo.boundingBox!.min.y).toBeCloseTo(0, 2);
    expect(geo.getAttribute('position').count / 3).toBeLessThan(400);
  });
});

describe('«Скільки впаде?»', () => {
  it('offers three numbers, smallest first, the length among them', () => {
    for (let total = 3; total <= 20; total++) {
      for (let length = 3; length <= total; length++) {
        const n = guessChoices(length, total);
        expect(n).toContain(length);
        expect(new Set(n).size).toBe(3);
        expect(n).toEqual([...n].sort((a, b) => a - b));
        expect(n[0]).toBeGreaterThan(0);
        if (total !== length) expect(n).toContain(total);
      }
    }
  });
  it('does not keep the right one in one place', () => {
    const places = new Set([[3, 3], [4, 4], [4, 9], [9, 9]].map(([l, t]) => guessChoices(l, t).indexOf(l)));
    expect(places.size).toBeGreaterThan(1);
  });
  it('tells how the guess came out', () => {
    expect([guessOutcome(5, 5), guessOutcome(4, 6), guessOutcome(9, 6)]).toEqual(['right', 'more', 'less']);
  });
});
