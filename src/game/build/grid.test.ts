import { describe, expect, it } from 'vitest';
import { BUILD_VERSION, MAX_KINDS, counts, emptyGrid, erase, heightAt, kindFits, kindsOf, loadBuild, pieces, put, readBuild, storeBuild, topAt, writeBuild } from './grid';

const SIZE = { w: 8, d: 8, h: 3 };

describe('the plot: a column a cell, a piece on its top', () => {
  it('puts on top up to the height of the plot, the eraser takes the top one away', () => {
    const g = emptyGrid(8, 8, 3);
    expect(put(g, 2, 5, 'floor')).toBe(true);
    expect(put(g, 2, 5, 'wall', 1)).toBe(true);
    expect(put(g, 2, 5, 'wall_window', 5)).toBe(true);           // a turn is a quarter: 5 -> 1
    expect(put(g, 2, 5, 'wall')).toBe(false);                    // three high at most
    expect(heightAt(g, 2, 5)).toBe(3);
    expect(topAt(g, 2, 5)).toEqual({ kind: 'wall_window', rot: 1 });
    expect(erase(g, 2, 5)).toEqual({ kind: 'wall_window', rot: 1 });
    expect(topAt(g, 2, 5)).toEqual({ kind: 'wall', rot: 1 });
    expect(heightAt(g, 0, 0)).toBe(0);
    expect(erase(g, 0, 0)).toBeNull();
  });
  it('off the plot: nothing put, nothing taken', () => {
    const g = emptyGrid(6, 6, 3);
    for (const [x, z] of [[-1, 0], [6, 0], [0, 6], [1.5, 2]]) {
      expect(put(g, x, z, 'wall')).toBe(false);
      expect(erase(g, x, z)).toBeNull();
      expect(heightAt(g, x, z)).toBe(-1);
    }
    expect(put(g, 1, 1, '')).toBe(false);
  });
  it('every piece with its cell and floor; the count of each kind', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 0, 0, 'wall'); put(g, 0, 0, 'wall'); put(g, 7, 7, 'door', 2);
    expect(pieces(g)).toEqual([
      { x: 0, z: 0, f: 0, piece: { kind: 'wall', rot: 0 } }, { x: 0, z: 0, f: 1, piece: { kind: 'wall', rot: 0 } },
      { x: 7, z: 7, f: 0, piece: { kind: 'door', rot: 2 } },
    ]);
    expect(counts(g)).toEqual({ wall: 2, door: 1 });
  });
});

describe('a garden bed', () => {
  it('lies on the ground only; nothing is put on it; the eraser takes it away', () => {
    const g = emptyGrid(8, 8, 3);
    expect(put(g, 0, 0, 'bed')).toBe(true);
    expect(put(g, 0, 0, 'wall')).toBe(false);
    expect(put(g, 0, 0, 'bed')).toBe(false);
    put(g, 1, 0, 'floor');
    expect(put(g, 1, 0, 'bed')).toBe(false);
    expect(erase(g, 0, 0)).toEqual({ kind: 'bed', rot: 0 });
    expect(put(g, 0, 0, 'wall')).toBe(true);
  });
});

describe('the plot in the save', () => {
  it('written and read: the same plot; two characters a cell and floor, x first, then z, then the floor', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 1, 0, 'wall_blue', 3); put(g, 1, 0, 'wall_window'); put(g, 0, 2, 'door', 1);
    const f = writeBuild(g)!;
    expect(f).toMatchObject({ v: BUILD_VERSION, w: 8, d: 8, h: 3, kinds: ['wall_blue', 'wall_window', 'door'] });     // in the order met, cell by cell
    expect(f.cells).toHaveLength(8 * 8 * 3 * 2);
    expect(f.cells.slice(2, 4)).toBe('03');                       // x 1, z 0, floor 0: wall_blue turned 3
    expect(f.cells.slice((2 * 8 + 0) * 2, (2 * 8 + 0) * 2 + 2)).toBe('21');      // x 0, z 2: the door turned 1
    expect(f.cells.slice((64 + 1) * 2, (64 + 1) * 2 + 2)).toBe('10');            // floor 1 of x 1, z 0: the window
    const r = readBuild(JSON.parse(JSON.stringify(f)), SIZE);
    expect(r.state).toBe('ok');
    expect(r.grid!.cols).toEqual(g.cols);
  });
  it('only the kinds in use: one put and taken away takes no place of the 62', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 0, 0, 'lamp'); erase(g, 0, 0); put(g, 0, 0, 'wall');
    expect(writeBuild(g)!.kinds).toEqual(['wall']);
    const many = emptyGrid(8, 8, 3);
    for (let i = 0; i < MAX_KINDS + 1; i++) put(many, i % 8, Math.floor(i / 8), `k${i}`);
    expect(writeBuild(many)).toBeNull();                          // more than the field can name: not written
  });
  it('62 kinds on one plot (2026-12-07: 51 kinds in the game, over the 36 of 0-9a-z): 37 to 62 written and read the same; the 63rd does not fit', () => {
    expect(MAX_KINDS).toBe(62);
    for (const n of [36, 37, 51, 62]) {
      const g = emptyGrid(8, 8, 3);
      for (let i = 0; i < n; i++) put(g, i % 8, Math.floor(i / 8), `k${i}`, i % 4);
      const ws: Record<string, unknown> = {};
      expect(storeBuild(ws, g), `${n}`).toBe(true);
      const r = readBuild(JSON.parse(JSON.stringify(ws.build)), SIZE);
      expect(r.state).toBe('ok');
      expect(r.grid!.cols, `${n}`).toEqual(g.cols);
      expect(kindsOf(r.grid!)).toHaveLength(n);
    }
    const full = emptyGrid(8, 8, 3);
    for (let i = 0; i < 62; i++) put(full, i % 8, Math.floor(i / 8), `k${i}`);
    expect(kindFits(full, 'k5')).toBe(true);                       // a kind standing already: always
    expect(kindFits(full, 'k62')).toBe(false);                     // a 63rd: not put (the building says why)
    erase(full, 0, 0);
    expect(kindFits(full, 'k62')).toBe(true);                      // one kind taken away: room again
  });
  it('the reader of 36 digits (main before 2026-12-07) reads a field of 62 as a plot: the 36 kinds kept, those past them gone, nothing damaged', () => {
    // the loop of readBuild as published (src/game/build/grid.ts at ba8123cb): DIGITS 0-9a-z, a digit it does not know - `continue`
    const OLD = '0123456789abcdefghijklmnopqrstuvwxyz';
    const oldRead = (f: { w: number; d: number; h: number; kinds: string[]; cells: string }) => {
      const g = emptyGrid(f.w, f.d, f.h);
      for (let fl = 0; fl < f.h; fl++) for (let z = 0; z < f.d; z++) for (let x = 0; x < f.w; x++) {
        const i = ((fl * f.d + z) * f.w + x) * 2, k = f.cells[i], r = f.cells[i + 1];
        if (k === '.') continue;
        const kind = f.kinds[OLD.indexOf(k)];
        if (!kind || !/^[0-3]$/.test(r)) continue;
        g.cols[x + z * f.w].push({ kind, rot: Number(r) as 0 });
      }
      return g;
    };
    const g = emptyGrid(8, 8, 3);
    for (let i = 0; i < 40; i++) put(g, i % 8, Math.floor(i / 8), `k${i}`);
    const f = writeBuild(g)!;
    expect(f.v).toBe(BUILD_VERSION);                                // the same version: the old code reads it
    const old = oldRead(f);
    expect(kindsOf(old)).toEqual(Array.from({ length: 36 }, (_, i) => `k${i}`));
    expect(pieces(old)).toHaveLength(36);
  });
  it('no field: an empty plot of the size asked; damaged: empty, its text kept aside once', () => {
    expect(readBuild(undefined, SIZE)).toMatchObject({ state: 'none' });
    expect(readBuild(undefined, SIZE).grid!.cols).toHaveLength(64);
    for (const bad of ['x', 7, [], { v: 1, w: 8, d: 8, h: 3, kinds: [], cells: 'short' }, { v: 0, w: 8, d: 8, h: 3, kinds: [], cells: '' }, { v: 1, w: 99, d: 8, h: 3, kinds: [], cells: '' }]) {
      expect(readBuild(bad, SIZE).state, JSON.stringify(bad)).toBe('damaged');
    }
    const ws: Record<string, unknown> = { build: { v: 1, cells: 'oops' } };
    expect(loadBuild(ws, SIZE).state).toBe('damaged');
    expect(ws.build_damaged).toBe('{"v":1,"cells":"oops"}');
    ws.build = 'again';
    loadBuild(ws, SIZE);
    expect(ws.build_damaged).toBe('{"v":1,"cells":"oops"}');      // the first damage is kept, not written over
  });
  it('a field of a later version: neither read nor written over', () => {
    const later = { v: BUILD_VERSION + 1, w: 10, d: 10, h: 4, kinds: ['x'], cells: 'whatever', more: true };
    const ws: Record<string, unknown> = { build: later };
    expect(loadBuild(ws, SIZE)).toEqual({ state: 'newer', grid: null });
    const g = emptyGrid(8, 8, 3); put(g, 0, 0, 'wall');
    expect(storeBuild(ws, g)).toBe(false);
    expect(ws.build).toBe(later);
    expect(ws.build_damaged).toBeUndefined();
  });
  it('a piece of a kind the field does not name is gone; one over an empty cell falls onto what is under it', () => {
    const cells = Array.from({ length: 8 * 8 * 3 }, () => '.0');
    cells[0] = '00';            // x 0, z 0, floor 0: kinds[0]
    cells[64 + 1] = '00';       // floor 1 of x 1, z 0 over nothing: falls to floor 0
    cells[2] = '50';            // x 2: no kind 5
    cells[3] = '07';            // x 3: no turn 7
    const r = readBuild({ v: 1, w: 8, d: 8, h: 3, kinds: ['wall'], cells: cells.join('') }, SIZE);
    expect(r.state).toBe('ok');
    expect(heightAt(r.grid!, 0, 0)).toBe(1);
    expect(topAt(r.grid!, 1, 0)).toEqual({ kind: 'wall', rot: 0 });
    expect(heightAt(r.grid!, 1, 0)).toBe(1);
    expect(heightAt(r.grid!, 2, 0)).toBe(0);
    expect(heightAt(r.grid!, 3, 0)).toBe(0);
  });
  it('stored into a world\'s state: the field written; a plot of 8x8x3 well under a kilobyte', () => {
    const ws: Record<string, unknown> = {};
    const g = emptyGrid(8, 8, 3);
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) for (let f = 0; f < 3; f++) put(g, x, z, `wall_${(x + z + f) % 6}`);
    expect(storeBuild(ws, g)).toBe(true);
    expect(JSON.stringify(ws.build).length).toBeLessThan(1000);
    expect(loadBuild(JSON.parse(JSON.stringify(ws)), SIZE).grid!.cols).toEqual(g.cols);
  });
});
