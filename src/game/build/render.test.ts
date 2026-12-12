import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { emptyGrid, pieces, put } from './grid';
import { HOME_SHAPES, REWARD_SHAPES, SHAPES, WORLD_SHAPES } from './pieces';
import { MODEL_SHAPES } from './yard';
import { SEASON_LIT } from './season-gifts';
import { PLANTS, PLANT_SHAPES, WORLD_PLANTS } from './plants';
import { EDGE_THIN, SHADOWED, createBuildView, edgeMatrix, fenceSpans } from './render';
import { emptyEdges, putEdge } from './edges';

/** The draw calls of the group as the renderer would count them: a mesh with copies (or any roof) once, twice if it casts a shadow. */
function calls(group: THREE.Group) {
  let n = 0;
  group.traverse((o) => {
    const m = o as THREE.Mesh & { count?: number };
    if (!m.isMesh || !m.visible) return;
    const drawn = (m as THREE.InstancedMesh).isInstancedMesh ? m.count! > 0 : (m as unknown as THREE.BatchedMesh).isBatchedMesh ? true : m.geometry.getAttribute('position') !== undefined;
    if (drawn) n += m.castShadow ? 2 : 1;
  });
  return n;
}

describe('the building drawn', () => {
  it('a plot of every kind but the model\'s of the yard: 21 draw calls at most with the roof, the batch of the yard hidden', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 });
    const g = emptyGrid(8, 8, 3);
    const kinds = ['floor', 'wall', 'wall_rose', 'wall_sky', 'wall_window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed', 'bench', 'pethouse', ...WORLD_SHAPES, ...HOME_SHAPES];
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) for (let f = 0; f < 3; f++) put(g, x, z, kinds[(x + z * 3 + f) % kinds.length]);
    v.update(g);
    expect(calls(v.group)).toBeLessThanOrEqual(21);
    expect(v.group.getObjectByName('build-yard')!.visible).toBe(false);
  });
  it('a plot full of every kind: one mesh a shape whatever the count, the worlds\' own all in one, the yard\'s in theirs; no more than 23 draw calls with the roof', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 });
    const g = emptyGrid(8, 8, 3);
    const kinds = ['floor', 'wall', 'wall_rose', 'wall_sky', 'wall_window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed', 'bench', 'pethouse', ...WORLD_SHAPES, ...HOME_SHAPES, ...MODEL_SHAPES];
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) for (let f = 0; f < 3; f++) put(g, x, z, kinds[(x + z * 8 + f * 64) % kinds.length]);
    v.update(g);
    const meshes: THREE.Object3D[] = [];
    v.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o); });
    expect(meshes).toHaveLength(SHAPES.length + 2 + 1 + PLANT_SHAPES.length + 2 + SEASON_LIT.length);      // 11 shapes, 2 glows, the roof, 6 of the beds, the worlds' batch, the yard's, the gifts' own glows (hidden)
    expect(calls(v.group)).toBeLessThanOrEqual(23);
    expect(v.group.getObjectByName('build-yard')!.visible).toBe(true);
    // and every plant at every step growing in beds: six calls more, none a shadow; the worlds' ripe plants in the batch
    v.plants(PLANTS.flatMap((plant, i) => [0, 1, 2].map((stage) => ({ x: i, z: stage, plant, stage: stage as 0 | 1 | 2 }))));
    expect(calls(v.group)).toBeLessThanOrEqual(30);
    for (const p of WORLD_PLANTS) expect(v.counts()[`plant-${p}`]).toBe(1);
    for (const s of [...WORLD_SHAPES, ...HOME_SHAPES, ...MODEL_SHAPES]) expect(v.counts()[s], s).toBeGreaterThan(0);
    v.swing({ '0,0': 1 });                                         // a gate swung open: still within the batch
    expect(calls(v.group)).toBeLessThanOrEqual(30);
    expect(v.counts()['plant-sprout']).toBe(PLANTS.length);
    expect(v.counts()['plant-sunflower']).toBe(1);
    const c = v.counts();
    expect(Object.entries(c).filter(([k]) => k !== 'roof' && !k.startsWith('plant-')).reduce((a, [, n]) => a + n, 0)).toBe(pieces(g).length);      // every piece drawn (a bed takes nothing on it)
    expect(SHADOWED).not.toContain('fence');
    // the rewards (PLAY-65) cast no shadow: two calls, not four
    for (const s of REWARD_SHAPES) expect(SHADOWED).not.toContain(s);
  });
  it('the ice lantern of the winter: its own glow drawn only while one stands - one call more, none before', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 });
    const g = emptyGrid(8, 8, 3);
    put(g, 1, 1, 'snowman');
    v.update(g);
    const glow = v.group.getObjectByName('build-icelamp-glow') as THREE.InstancedMesh;
    expect(glow.visible).toBe(false);
    const before = calls(v.group);
    put(g, 3, 3, 'icelamp'); put(g, 5, 5, 'icelamp');
    v.update(g);
    expect(glow.visible).toBe(true);
    expect(glow.count).toBe(2);
    expect(calls(v.group)).toBe(before + 1);
  });
  it('a hundred copies make no new material or geometry: the plot redrawn keeps its meshes', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 });
    const g = emptyGrid(8, 8, 3);
    const seen = () => { const s = new Set<unknown>(); v.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.name !== 'build-roof') { s.add(m.material); s.add(m.geometry); } }); return s; };
    v.update(g);
    const before = seen();
    for (let i = 0; i < 100; i++) put(g, i % 8, Math.floor(i / 8) % 8, i % 2 ? 'wall_rose' : 'lamp');
    v.update(g);
    expect(seen()).toEqual(before);
  });
  it('stacked: a piece over another stands on its height; turned a quarter by its turn', () => {
    const v = createBuildView({ w: 4, d: 4, h: 3 });
    const g = emptyGrid(4, 4, 3);
    put(g, 0, 0, 'floor'); put(g, 0, 0, 'wall', 1);
    v.update(g);
    const wall = v.group.getObjectByName('build-wall') as THREE.InstancedMesh, m = new THREE.Matrix4();
    wall.getMatrixAt(0, m);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s);
    expect(p.x).toBeCloseTo(-1.5); expect(p.y).toBeCloseTo(0.15); expect(p.z).toBeCloseTo(-1.5);
    expect(new THREE.Euler().setFromQuaternion(q).y).toBeCloseTo(Math.PI / 2);
  });
  it('a house: its roof drawn over a room only, hidden while she is inside', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 });
    const g = emptyGrid(8, 8, 3);
    for (const x of [0, 1, 2]) put(g, x, 0, 'wall');
    v.update(g);
    const roof = v.group.getObjectByName('build-roof') as THREE.Mesh;
    expect(roof.geometry.getAttribute('position')).toBeUndefined();      // a row of walls: no room, no roof
    for (let z = 1; z < 3; z++) for (const x of [0, 1, 2]) if (x !== 1 || z !== 1) put(g, x, z, z === 2 && x === 1 ? 'door' : 'wall');
    v.update(g);
    expect(roof.geometry.getAttribute('position').count).toBe(18);
    v.inside(true);
    expect(roof.visible).toBe(false);
    v.dispose();
    expect(v.group.parent).toBeNull();
  });
});

describe('a fence joins its neighbours by itself', () => {
  const sorted = (a: number[]) => [...a].sort();
  it('alone or with one neighbour it runs straight; at a corner, a T, a cross it turns to each fence beside it', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 3, 3, 'fence', 1);
    expect(sorted(fenceSpans(g, 3, 3, 0, 1))).toEqual([1, 3]);           // alone: along its own turn (-z and +z)
    put(g, 4, 3, 'fence_rose');
    expect(sorted(fenceSpans(g, 3, 3, 0, 1))).toEqual([0, 2]);           // one to the +x: straight through
    put(g, 3, 4, 'fence');
    expect(sorted(fenceSpans(g, 3, 3, 0, 1))).toEqual([0, 3]);           // a corner: +x and +z
    put(g, 3, 2, 'shellfence');
    expect(sorted(fenceSpans(g, 3, 3, 0, 1))).toEqual([0, 1, 3]);        // a T, the sea's shells a fence too
    put(g, 2, 3, 'fence');
    expect(sorted(fenceSpans(g, 3, 3, 0, 1))).toEqual([0, 1, 2, 3]);     // a cross
  });
  it('a gate joins a fence beside it along its posts only; a wall never does; another floor is not beside it', () => {
    const g = emptyGrid(8, 8, 3);
    put(g, 3, 3, 'fence'); put(g, 4, 3, 'gate', 0); put(g, 3, 4, 'gate', 0); put(g, 2, 3, 'wall');
    expect(sorted(fenceSpans(g, 3, 3, 0, 1))).toEqual([0, 2]);           // the gate on +x (its posts along x); the one on +z is across
    const h = emptyGrid(8, 8, 3);
    put(h, 3, 3, 'floor'); put(h, 3, 3, 'fence'); put(h, 4, 3, 'fence');
    expect(sorted(fenceSpans(h, 3, 3, 1, 0))).toEqual([0, 2]);           // up on a floor: the fence below the floor's height is not its neighbour
    expect(sorted(fenceSpans(h, 3, 3, 1, 1))).toEqual([1, 3]);
  });
  it('the sea\'s fence of shells too: by half spans in the worlds\' batch, joined to a fence beside it; counted as its pieces', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 }), g = emptyGrid(8, 8, 3);
    for (const [x, z] of [[1, 1], [2, 1], [2, 2]]) put(g, x, z, 'shellfence');
    v.update(g);
    const batch = v.group.getObjectByName('build-world') as THREE.BatchedMesh;
    expect(v.counts().shellfence).toBe(3);
    expect(batch.instanceCount).toBe(6);                                   // an L: each piece two halves
    expect(sorted(fenceSpans(g, 2, 1, 0, 0))).toEqual([2, 3]);             // the corner: to -x and +z
    put(g, 3, 2, 'fence'); v.update(g);
    expect(sorted(fenceSpans(g, 2, 2, 0, 0))).toEqual([0, 1]);             // joined to the wooden fence beside it
    v.dispose();
  });
  it('drawn by half spans in one mesh: a ring of fence, its corners turned; counted as the pieces it is', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 }), g = emptyGrid(8, 8, 3);
    for (const [x, z] of [[1, 1], [2, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]]) put(g, x, z, 'fence');
    put(g, 2, 3, 'gate', 0);
    v.update(g);
    const m = v.group.getObjectByName('build-fence') as THREE.InstancedMesh;
    expect(v.counts().fence).toBe(7);
    // the corners two halves, the sides two, the two by the gate two: 7 pieces of two halves each
    expect(m.count).toBe(14);
    v.dispose();
  });
});

describe('the outline of the roofs while she builds', () => {
  it('building: the roof hidden, its outline shown - a room warm and whole, open walls dashed; inside and building both kept', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 }), g = emptyGrid(8, 8, 3);
    for (const [x, z] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2], [5, 0], [6, 0]]) put(g, x, z, 'wall');
    v.update(g);
    const roof = v.group.getObjectByName('build-roof')!, outline = v.group.getObjectByName('build-roof-outline') as THREE.LineSegments;
    expect(roof.visible).toBe(true); expect(outline.visible).toBe(false);
    v.building(true);
    expect(roof.visible).toBe(false); expect(outline.visible).toBe(true);
    expect(v.counts().outline).toBe(2);                                  // the room's roof and the open pair's
    const colours = outline.geometry.getAttribute('color').array as Float32Array;
    const warm = new THREE.Color('#ffc94d');
    const firstIsWarm = Math.abs(colours[0] - warm.r) < 1e-6 && Math.abs(colours[2] - warm.b) < 1e-6;
    expect(firstIsWarm).toBe(true);
    // 9 edges whole of the room; the open pair's edges cut into dashes: more than 9 segments of white
    const n = outline.geometry.getAttribute('position').count / 2;
    expect(n).toBeGreaterThan(18);
    // a wall more closes the pair into nothing new: the outline follows the plot while she builds
    put(g, 7, 0, 'wall'); v.update(g);
    expect(v.counts().outline).toBe(2);
    v.inside(true); v.building(false);
    expect(roof.visible).toBe(false); expect(outline.visible).toBe(false);   // still inside: still hidden
    v.inside(false);
    expect(roof.visible).toBe(true);
    v.dispose();
  });
});

describe('the walls on the edges, drawn', () => {
  it('in the same meshes as the walls in cells, squeezed across; a door as it is; the worlds\' walls in their batch; no mesh more', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 }), g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    const before = v.group.children.length;
    for (const z of [2, 3]) { putEdge(e, 'x', 2, z, 'wall'); putEdge(e, 'x', 4, z, 'wall_rose'); }
    putEdge(e, 'z', 2, 2, 'door'); putEdge(e, 'z', 2, 3, 'wall_window'); putEdge(e, 'z', 4, 2, 'logwall'); putEdge(e, 'z', 4, 3, 'wall');
    v.update(g, e);
    expect(v.group.children.length).toBe(before);
    expect(v.counts()).toMatchObject({ wall: 5, window: 1, door: 1, logwall: 1, edges: 8, roof: 1 });
    const wall = v.group.getObjectByName('build-wall') as THREE.InstancedMesh, m = new THREE.Matrix4();
    wall.getMatrixAt(0, m);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    m.decompose(p, q, sc);
    expect(p.x).toBeCloseTo(-2); expect(p.z).toBeCloseTo(-1.5); expect(sc.z).toBeCloseTo(EDGE_THIN);
    const door = v.group.getObjectByName('build-door') as THREE.InstancedMesh;
    door.getMatrixAt(0, m); m.decompose(p, q, sc);
    expect(sc.z).toBeCloseTo(1); expect(p.z).toBeCloseTo(-2);
    const glow = v.group.getObjectByName('build-window-glow') as THREE.InstancedMesh;
    expect(glow.count).toBe(1);
    v.dispose();
  });
  it('edgeMatrix: the middle of its line, a metre a floor, along z on a line x and along x on a line z', () => {
    const e = { w: 8, d: 8 }, p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    edgeMatrix(e, 'x', 0, 7, 2, undefined, 'wall_window').decompose(p, q, s);
    expect([p.x, p.y, p.z]).toEqual([-4, 2, 3.5].map((n) => expect.closeTo(n)));
    expect(new THREE.Vector3(1, 0, 0).applyQuaternion(q).z).toBeCloseTo(-1);      // its length along the line
    edgeMatrix(e, 'z', 8, 0, 0).decompose(p, q, s);
    expect([p.x, p.z]).toEqual([-3.5, 4].map((n) => expect.closeTo(n)));
    expect(s.z).toBeCloseTo(EDGE_THIN);
  });
  it('the outline while she builds counts the edges: a room of them whole, walls on edges with no room a roof to come', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 }), g = emptyGrid(8, 8, 3), e = emptyEdges(8, 8, 3);
    for (const z of [2, 3]) { putEdge(e, 'x', 2, z, 'wall'); putEdge(e, 'x', 4, z, 'wall'); }
    for (const x of [2, 3]) { putEdge(e, 'z', 2, x, 'wall'); putEdge(e, 'z', 4, x, 'wall'); }
    putEdge(e, 'x', 7, 0, 'wall');
    v.update(g, e); v.building(true);
    expect(v.counts().roof).toBe(1);
    expect(v.counts().outline).toBe(2);
    v.swing({});                                                         // a redraw keeps the edges
    expect(v.counts().edges).toBe(9);
    v.dispose();
  });
});
