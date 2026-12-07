import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { emptyGrid, pieces, put } from './grid';
import { HOME_SHAPES, REWARD_SHAPES, SHAPES, WORLD_SHAPES } from './pieces';
import { PLANTS, PLANT_SHAPES, WORLD_PLANTS } from './plants';
import { SHADOWED, createBuildView } from './render';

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
  it('a plot full of every kind: one mesh a shape whatever the count, the worlds\' own all in one; no more than 21 draw calls with the roof', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 });
    const g = emptyGrid(8, 8, 3);
    const kinds = ['floor', 'wall', 'wall_rose', 'wall_sky', 'wall_window', 'door', 'fence', 'path', 'flowerbed', 'lamp', 'bed', 'bench', 'pethouse', ...WORLD_SHAPES, ...HOME_SHAPES];
    for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) for (let f = 0; f < 3; f++) put(g, x, z, kinds[(x + z * 3 + f) % kinds.length]);
    v.update(g);
    const meshes: THREE.Object3D[] = [];
    v.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o); });
    expect(meshes).toHaveLength(SHAPES.length + 2 + 1 + PLANT_SHAPES.length + 1);      // 11 shapes, 2 glows, the roof, 6 of the beds, the worlds' batch
    expect(calls(v.group)).toBeLessThanOrEqual(21);
    // and every plant at every step growing in beds: six calls more, none a shadow; the worlds' ripe plants in the batch
    v.plants(PLANTS.flatMap((plant, i) => [0, 1, 2].map((stage) => ({ x: i, z: stage, plant, stage: stage as 0 | 1 | 2 }))));
    expect(calls(v.group)).toBeLessThanOrEqual(28);
    for (const p of WORLD_PLANTS) expect(v.counts()[`plant-${p}`]).toBe(1);
    for (const s of [...WORLD_SHAPES, ...HOME_SHAPES]) expect(v.counts()[s], s).toBeGreaterThan(0);
    v.swing({ '0,0': 1 });                                         // a gate swung open: still within the batch
    expect(calls(v.group)).toBeLessThanOrEqual(28);
    expect(v.counts()['plant-sprout']).toBe(PLANTS.length);
    expect(v.counts()['plant-sunflower']).toBe(1);
    const c = v.counts();
    expect(Object.entries(c).filter(([k]) => k !== 'roof' && !k.startsWith('plant-')).reduce((a, [, n]) => a + n, 0)).toBe(pieces(g).length);      // every piece drawn (a bed takes nothing on it)
    expect(SHADOWED).not.toContain('fence');
    // the rewards (PLAY-65) cast no shadow: two calls, not four
    for (const s of REWARD_SHAPES) expect(SHADOWED).not.toContain(s);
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
  it('a house: its roof drawn, hidden while she is inside', () => {
    const v = createBuildView({ w: 8, d: 8, h: 3 });
    const g = emptyGrid(8, 8, 3);
    for (const x of [0, 1, 2]) put(g, x, 0, 'wall');
    v.update(g);
    const roof = v.group.getObjectByName('build-roof') as THREE.Mesh;
    expect(roof.geometry.getAttribute('position').count).toBe(18);
    v.inside(true);
    expect(roof.visible).toBe(false);
    v.dispose();
    expect(v.group.parent).toBeNull();
  });
});
