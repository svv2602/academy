/**
 * The walls on the edges of the cells (./edges.ts): their places, putting and taking away, and the field of the save - read
 * and written whole, an unknown key kept inside it and beside it, a later version untouched, a damaged one read as none
 * with its text kept, and a whole save of version 5 with the field and without (the child's save is the first risk).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, loadSave, storeSave, type Save } from '../../core/save';
import { emptyGrid, loadBuild, put, storeBuild, writeBuild } from './grid';
import {
  EDGES_VERSION, edgeAt, edgeCounts, edgePieces, edgePlace, edgeTop, emptyEdges, eraseEdge, loadEdges, onEdge, putEdge, readEdges,
  storeEdges, writeEdges, type Edges,
} from './edges';

const SIZE = { w: 8, d: 8, h: 3 };

/** A room of four cells by edges (x 2..3, z 2..3), a door on its near side, a window on its far one. */
function room(): Edges {
  const e = emptyEdges(8, 8, 3);
  for (const j of [2, 3]) { putEdge(e, 'x', 2, j, 'wall'); putEdge(e, 'x', 4, j, 'wall_rose'); }
  putEdge(e, 'z', 2, 2, 'door', 1); putEdge(e, 'z', 2, 3, 'wall');
  putEdge(e, 'z', 4, 2, 'wall_window'); putEdge(e, 'z', 4, 3, 'logwall');
  return e;
}

describe('the edges and their pieces', () => {
  it('an edge of each line: x on the lines 0..w over a cell along z, z on the lines 0..d over a cell along x; none beyond', () => {
    const e = emptyEdges(8, 8, 3);
    expect(e.x).toHaveLength(9 * 8); expect(e.z).toHaveLength(8 * 9);
    expect(edgeAt(e, 'x', 8, 7)).toEqual([]); expect(edgeAt(e, 'z', 8, 7)).toEqual([]);
    for (const [a, i, j] of [['x', 9, 0], ['x', 0, 8], ['z', 9, 0], ['z', 0, 8], ['x', -1, 0], ['x', 0.5, 0]] as const) expect(edgeAt(e, a, i, j), `${a} ${i} ${j}`).toBeNull();
  });
  it('a house\'s piece on top of an edge (a wall of any colour or world, a window, a door); nothing else; the column full at h', () => {
    const e = emptyEdges(8, 8, 3);
    for (const k of ['wall', 'wall_sky', 'wall_window', 'door', 'logwall', 'gingerwall']) expect(onEdge(k), k).toBe(true);
    for (const k of ['fence', 'bed', 'floor', 'lamp', 'gate', 'table', 'shellfence']) { expect(onEdge(k), k).toBe(false); expect(putEdge(e, 'x', 1, 1, k), k).toBe(false); }
    expect(putEdge(e, 'x', 1, 1, 'wall')).toBe(true); expect(putEdge(e, 'x', 1, 1, 'wall_window', 6)).toBe(true); expect(putEdge(e, 'x', 1, 1, 'wall')).toBe(true);
    expect(putEdge(e, 'x', 1, 1, 'wall')).toBe(false);
    expect(edgeTop(e, 'x', 1, 1)).toEqual({ kind: 'wall', rot: 0 });
    expect(edgeAt(e, 'x', 1, 1)![1]).toEqual({ kind: 'wall_window', rot: 2 });
    expect(eraseEdge(e, 'x', 1, 1)).toEqual({ kind: 'wall', rot: 0 });
    expect(edgeCounts(e)).toEqual({ wall: 1, wall_window: 1 });
    expect(eraseEdge(e, 'z', 0, 0)).toBeNull();
  });
  it('where an edge stands: the middle of its line over its cell, along z or along x', () => {
    const e = emptyEdges(8, 8, 3);
    expect(edgePlace(e, 'x', 0, 0)).toEqual({ x: -4, z: -3.5, yaw: Math.PI / 2 });
    expect(edgePlace(e, 'x', 8, 7)).toEqual({ x: 4, z: 3.5, yaw: Math.PI / 2 });
    expect(edgePlace(e, 'z', 4, 2)).toEqual({ x: -1.5, z: 0, yaw: 0 });
    expect(edgePieces(room()).map((p) => `${p.axis}${p.i},${p.j}`).sort()).toEqual(['x2,2', 'x2,3', 'x4,2', 'x4,3', 'z2,2', 'z2,3', 'z4,2', 'z4,3'].sort());
  });
});

describe('the field of the save', () => {
  it('read and written whole: the same edges, the same field again; 432 + 432 characters on 8 × 8 × 3', () => {
    const e = room(), f = writeEdges(e)!;
    expect(f.v).toBe(EDGES_VERSION);
    expect(f.x).toHaveLength(432); expect(f.z).toHaveLength(432);
    const back = readEdges(JSON.parse(JSON.stringify(f)), SIZE);
    expect(back.state).toBe('ok');
    expect(back.edges).toEqual(e);
    expect(writeEdges(back.edges!)).toEqual(f);
  });
  it('none yet: no edges; a later version: not read, not written over; damaged: no edges, its text kept beside once', () => {
    expect(readEdges(undefined, SIZE)).toEqual({ state: 'none', edges: emptyEdges(8, 8, 3) });
    const later = { v: EDGES_VERSION + 1, anything: 'of a later code' };
    expect(readEdges(later, SIZE)).toEqual({ state: 'newer', edges: null });
    const ws: Record<string, unknown> = { edges: later };
    expect(storeEdges(ws, room())).toBe(false);
    expect(ws.edges).toBe(later);
    for (const bad of ['text', [1, 2], { v: 1, w: 8, d: 8, h: 3, kinds: [], x: 'short', z: '' }, { v: 0 }]) {
      const w2: Record<string, unknown> = { edges: bad };
      expect(loadEdges(w2, SIZE)).toEqual({ state: 'damaged', edges: emptyEdges(8, 8, 3) });
      expect(w2.edges_damaged).toBe(JSON.stringify(bad));
      w2.edges = { v: 1, broken: 'again' };
      loadEdges(w2, SIZE);
      expect(w2.edges_damaged).toBe(JSON.stringify(bad));          // the first damage kept, not written over
    }
  });
  it('a key it does not know: kept inside the field when written again, and beside it in the world', () => {
    const ws: Record<string, unknown> = { edges: { ...writeEdges(room())!, later: { a: 1 } }, someLater: 'kept' };
    const r = loadEdges(ws, SIZE);
    expect(r.state).toBe('ok');
    putEdge(r.edges!, 'z', 0, 0, 'wall');
    expect(storeEdges(ws, r.edges!)).toBe(true);
    expect((ws.edges as { later?: unknown }).later).toEqual({ a: 1 });
    expect(ws.someLater).toBe('kept');
    expect(readEdges(ws.edges, SIZE).edges).toEqual(r.edges);
  });
  it('a piece of a kind the field does not name, or no kind of an edge, is gone; one over an empty floor falls; a bad turn is gone', () => {
    const f = writeEdges(room())!;
    const kinds = [...f.kinds, 'fence'];
    const x = f.x.split('');
    // the edge x 2 over z 0 on floor 1 (nothing under it): a wall; x 3 over z 0: a fence; x 5 over z 0: a kind past the list; x 6: a bad turn
    const at = (i: number, j: number, fl: number) => ((fl * 8 + j) * 9 + i) * 2;
    x.splice(at(2, 0, 1), 2, '0', '0'); x.splice(at(3, 0, 0), 2, String(kinds.length - 1), '0');
    x.splice(at(5, 0, 0), 2, 'Z', '0'); x.splice(at(6, 0, 0), 2, '0', '7');
    const r = readEdges({ ...f, kinds, x: x.join('') }, SIZE);
    expect(r.state).toBe('ok');
    expect(edgeAt(r.edges!, 'x', 2, 0)).toEqual([{ kind: f.kinds[0], rot: 0 }]);     // fell to the ground floor
    expect(edgeAt(r.edges!, 'x', 3, 0)).toEqual([]);
    expect(edgeAt(r.edges!, 'x', 5, 0)).toEqual([]);
    expect(edgeAt(r.edges!, 'x', 6, 0)).toEqual([]);
  });
});

describe('a whole save of version 5 with the edges and without (the child\'s save)', () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); },
      get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null };
  };
  beforeEach(() => { vi.stubGlobal('localStorage', memory()); loadSave(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('the edges beside the building: loaded and stored again as they were; the building at version 1, untouched by them', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 0, 0, 'wall'); put(g, 1, 0, 'door');
    const s = defaultSave() as Save & { worlds: Record<string, Record<string, unknown>> };
    s.worlds.glade = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
    storeBuild(s.worlds.glade, g); storeEdges(s.worlds.glade, room());
    storeSave(s);
    const again = loadSave() as Save & { worlds: Record<string, Record<string, unknown>> };
    expect(again.worlds.glade.build).toEqual(writeBuild(g));
    expect((again.worlds.glade.build as { v: number }).v).toBe(1);
    expect(loadEdges(again.worlds.glade, SIZE)).toEqual({ state: 'ok', edges: room() });
    storeSave(again);
    expect(loadSave()).toEqual(again);
  });
  it('a game that knows no edges (the build alone, as main before them): the field is kept as it is through its writes', () => {
    const s = defaultSave() as Save & { worlds: Record<string, Record<string, unknown>> };
    s.worlds.glade = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
    storeEdges(s.worlds.glade, room());
    const field = JSON.parse(JSON.stringify(s.worlds.glade.edges));
    storeSave(s);
    // what an earlier game does: reads its building, puts a piece, writes only the building and the save
    const read = loadSave() as Save & { worlds: Record<string, Record<string, unknown>> };
    const b = loadBuild(read.worlds.glade, SIZE);
    put(b.grid!, 5, 5, 'wall'); storeBuild(read.worlds.glade, b.grid!);
    storeSave(read);
    expect((loadSave() as Save & { worlds: Record<string, Record<string, unknown>> }).worlds.glade.edges).toEqual(field);
  });
  it('without the field: no edges, nothing written for it until one is put', () => {
    const s = defaultSave() as Save & { worlds: Record<string, Record<string, unknown>> };
    s.worlds.glade = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
    storeSave(s);
    const again = loadSave() as Save & { worlds: Record<string, Record<string, unknown>> };
    expect(again.worlds.glade.edges).toBeUndefined();
    expect(loadEdges(again.worlds.glade, SIZE)).toEqual({ state: 'none', edges: emptyEdges(8, 8, 3) });
    expect(again.worlds.glade.edges_damaged).toBeUndefined();
  });
});
