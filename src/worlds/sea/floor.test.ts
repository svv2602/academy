import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FLOOR_BITS, PLANKTON, bare, buildFloorLife, floorBitsGeometry, placeFloorBits } from './floor';
import { insideOf } from '../../game/worldtasks/blockers';
import { placeLife } from './scenery';
import { colliders } from './terrain';

describe('the open floor of the sea', () => {
  it('the small things lie on the open floor only, never on a way, a zone\'s middle or the grotto; the same each time', () => {
    const puts = placeFloorBits();
    expect(puts.length).toBe(FLOOR_BITS);
    for (const p of puts) expect(bare(p.x, p.z)).toBe(false);
    expect(placeFloorBits()).toEqual(puts);
  });
  it('a cluster is low and light: under 0.15 m, a few hundred triangles', () => {
    const g = floorBitsGeometry();
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeGreaterThan(-0.05);
    expect(g.boundingBox!.max.y).toBeLessThan(0.15);
    expect(g.getAttribute('position').count / 3).toBeLessThan(200);
  });
  it('three draws in the scene, no shadow: the grass as one pack, the small things, the plankton round her', () => {
    // the scenery's colliders first, as the world builds it (the corals and rocks: nothing lies in them)
    if (!colliders.length) for (const c of placeLife().corals) colliders.push({ x: c.x, z: c.z, r: 0.35 * c.s });
    const scene = new THREE.Scene(), f = buildFloorLife(scene);
    expect(f.grass).toHaveLength(1);
    const drawn = scene.children.filter((c) => (c as THREE.Mesh).isMesh || (c as THREE.Points).isPoints);
    expect(drawn).toHaveLength(3);
    expect(drawn.every((d) => !d.castShadow)).toBe(true);
    const pts = drawn.find((d) => (d as THREE.Points).isPoints) as THREE.Points;
    expect(pts.geometry.drawRange.count).toBe(PLANKTON);
    f.update(new THREE.Vector3(3, 1, 4), { domElement: { height: 600 } }, new THREE.PerspectiveCamera(55, 2, 0.1, 500));
    expect((pts.material as THREE.ShaderMaterial).uniforms.uCenter.value.toArray()).toEqual([3, 1, 4]);
    // a task open in the world: nothing of the grass or the small things stands on its place; closed - back where they were
    const g = f.grass[0], m = new THREE.Matrix4(), p = new THREE.Vector3();
    g.getMatrixAt(0, m); p.setFromMatrixPosition(m);
    const task = { center: p.clone(), facing: 0, extent: { side: 2, depth: 2 } } as never;
    f.keepOff(task);
    g.getMatrixAt(0, m); expect(new THREE.Vector3().setFromMatrixPosition(m).y).toBeLessThan(p.y - 50);
    f.keepOff(null);
    g.getMatrixAt(0, m); expect(new THREE.Vector3().setFromMatrixPosition(m).toArray()).toEqual(p.toArray());
    // judged as the world's check judges it (insideOf): a place whose middle stands a metre over the tufts' feet, which
    // their boxes reach (the sea grass on Khvylia's lock, 2026-12-06) - nothing of them left on it
    const high = { center: p.clone().setY(p.y + 1.05), facing: 0.4, extent: { side: 2.5, depth: 2 } } as never;
    expect(insideOf(scene, high).length).toBeGreaterThan(0);
    f.keepOff(high);
    expect(insideOf(scene, high).filter((b) => /sea-grass|floor-bits/.test(b.name))).toEqual([]);
    f.keepOff(null);
  });
});
