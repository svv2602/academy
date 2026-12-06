import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CROWN_R, ROBINS_EACH, ROBIN_GLADES, SQUIRREL_GLADES, buildCritters, createSquirrels, crownsOf, robinGeometry, squirrelGeometry, treeFeet } from './critters';
import { ZONES } from './layout';
import { leafyTrees } from './scenery';
import { height, pathDist } from './terrain';

vi.mock('../../core/audio', () => ({ sfx: vi.fn() }));

const trees = leafyTrees();
const meshes = (o: THREE.Object3D) => o.children.filter((c) => (c as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
function host(busy = false) {
  const scene = new THREE.Scene();
  return { scene, sparks: { burst: vi.fn() }, busy, started: () => true, touch: true } as never as Parameters<typeof buildCritters>[0] & { scene: THREE.Scene; sparks: { burst: ReturnType<typeof vi.fn> } };
}

describe('the robins and the squirrels of the forest', () => {
  it('a robin\'s perches are the crowns round its glade, up in the trees', () => {
    for (const z of ROBIN_GLADES) {
      const c = crownsOf(z, trees);
      expect(c.length).toBeGreaterThanOrEqual(2);
      for (const p of c) {
        const d = Math.hypot(p.x - ZONES[z].x, p.z - ZONES[z].z);
        expect(d).toBeGreaterThan(CROWN_R[0]); expect(d).toBeLessThan(CROWN_R[1]);
        expect(p.y - height(p.x, p.z)).toBeGreaterThan(4);
      }
    }
  });
  it('a squirrel runs between the feet of its glade\'s trees, off the paths, sits, and freezes at a tap', () => {
    for (const [z] of SQUIRREL_GLADES) {
      const f = treeFeet(z, trees);
      expect(f.length).toBeGreaterThanOrEqual(2);
      for (const p of f) expect(pathDist(p.x, p.z)).toBeGreaterThan(1.4);
    }
    const spots = treeFeet('grove', trees);
    const sq = createSquirrels([spots, spots]);
    const s = sq.all[0];
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) { sq.update(0.05); seen.add(s.state); expect(s.pos.y).toBeGreaterThanOrEqual(height(s.pos.x, s.pos.z) - 1e-6); }
    expect(seen).toEqual(new Set(['sit', 'run']));
    // it never leaves its tree feet's ground: within the hull of its spots
    const far = Math.max(...spots.map((p) => p.distanceTo(spots[0])));
    expect(s.pos.distanceTo(spots[0])).toBeLessThanOrEqual(far + 0.01);
    expect(sq.tap((x) => (x === s ? 10 : 999), 46)).toBe(s);
    expect(s.state).toBe('freeze'); expect(s.taps).toBe(1);
    expect(sq.tap(() => 999, 46)).toBeNull();
    // the same seed: the same life
    const a = createSquirrels([spots]), b = createSquirrels([spots]);
    for (let i = 0; i < 100; i++) { a.update(0.1); b.update(0.1); }
    expect(a.all[0].pos.toArray()).toEqual(b.all[0].pos.toArray());
  });
  it('their shapes stand on their feet facing +z; the wings and the tail are what moves', () => {
    for (const geo of [robinGeometry(), squirrelGeometry()]) {
      geo.computeBoundingBox();
      expect(geo.boundingBox!.min.y).toBeGreaterThan(-0.02);
      expect(geo.boundingBox!.min.y).toBeLessThan(0.02);
      const move = geo.getAttribute('move');
      const moving = Array.from({ length: move.count }, (_, i) => move.getX(i)).filter((w) => w > 0).length;
      expect(moving).toBeGreaterThan(0); expect(moving).toBeLessThan(move.count);
      expect(geo.getAttribute('position').count / 3).toBeLessThan(800);   // a few hundred triangles: the forest is near its 650k
    }
  });
  it('in the scene: two draw calls, no shadow; they live by themselves; a tap is theirs only while she is free', () => {
    const g = host(), c = buildCritters(g, trees);
    const ms = meshes(g.scene);
    expect(ms).toHaveLength(2);
    expect(ms.every((m) => !m.castShadow)).toBe(true);
    expect(c.herds.reduce((n, h) => n + h.all.length, 0)).toBe(ROBIN_GLADES.length * ROBINS_EACH);
    expect(c.squirrels.length).toBe(SQUIRREL_GLADES.reduce((n, [, k]) => n + k, 0));
    const before = c.squirrels.map((s) => s.pos.clone());
    for (let i = 0; i < 200; i++) c.update(0.05);
    expect(c.squirrels.some((s, i) => s.pos.distanceTo(before[i]) > 0.5)).toBe(true);
    // a tap right at a squirrel: it freezes, sparkles; while she is busy - nothing
    const s = c.squirrels[0];
    const at = (p: THREE.Vector3) => (Math.hypot(p.x - s.pos.x, p.z - s.pos.z) < 0.01 ? 0 : 999);
    expect(buildCritters(host(true), trees).tap(at)).toBe(false);
    expect(c.tap(at)).toBe(true);
    expect(s.state).toBe('freeze');
    expect(g.sparks.burst).toHaveBeenCalled();
  });
});
