// The flower bed at the gazebo (./bed.ts, PLAY-49): where its flowers stand, its mark, and the flock that opens it.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultWorld } from '../../core/save';
import { Butterflies } from '../../game/butterflies';
import { setMark } from '../../game/marks';
import { createWorldScope } from '../../game/scope';
import { BED_GAP, BED_MARK, BED_MAX, BED_R, FLIGHT_S, FLOWER_H, OPEN_S, bedOf, bedSpot, bloomBed, createBed } from './bed';
import { SHRINE } from './quests';

const GAZEBO_POSTS = 1.9;      // ./scenery.ts: the posts of the gazebo round its middle
const CRYSTAL_Y = 1.7;         // ./shrine.ts: the crystal over the middle of the gazebo

describe('the flower bed at the gazebo', () => {
  it('its spots: nine apart, round the gazebo outside its posts, none on its western side where she comes in', () => {
    const spots = Array.from({ length: BED_MAX }, (_, k) => bedSpot(k));
    for (const [k, p] of spots.entries()) {
      const r = Math.hypot(p.x - SHRINE.x, p.z - SHRINE.z);
      expect(r, `spot ${k}`).toBeGreaterThanOrEqual(BED_R[0] - 1e-9);
      expect(r, `spot ${k}`).toBeLessThanOrEqual(BED_R[1] + 1e-9);
      expect(r - GAZEBO_POSTS, `spot ${k} off the posts`).toBeGreaterThan(0.6);
      // the angle from the west (the way in): never inside the gap
      const fromWest = Math.abs(Math.atan2(p.z - SHRINE.z, -(p.x - SHRINE.x)));
      expect(fromWest, `spot ${k}`).toBeGreaterThanOrEqual(BED_GAP - 1e-9);
      for (const q of spots.slice(k + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.5);
    }
    // a few flowers stand spread round it: the first three on both sides and the east
    const a = [0, 1, 2].map((k) => Math.atan2(spots[k].z - SHRINE.z, spots[k].x - SHRINE.x));
    expect(Math.max(...a) - Math.min(...a)).toBeGreaterThan(Math.PI / 2);
    // low: the crystal over the middle of the gazebo stands well above them
    expect(FLOWER_H).toBeLessThan(CRYSTAL_Y / 2);
  });

  it('its mark: the number of flowers, the most there ever were, at most nine; a damaged one is none', () => {
    const ws = defaultWorld();
    expect(bedOf(ws)).toBe(0);
    expect(bloomBed(ws, 5, '2026-12-03')).toBe(true);
    expect(bedOf(ws)).toBe(5);
    expect(ws.marks?.[BED_MARK]).toMatchObject({ v: '5', day: '2026-12-03' });
    expect(bloomBed(ws, 3, '2026-12-04'), 'the task played again never makes it smaller').toBe(false);
    expect(bedOf(ws)).toBe(5);
    expect(bloomBed(ws, 12, '2026-12-05')).toBe(true);
    expect(bedOf(ws)).toBe(BED_MAX);
    for (const v of ['0', '-2', '10', 'many', '4.5']) { setMark(ws, BED_MARK, v, '2026-12-06'); expect(bedOf(ws), v).toBe(0); }
  });

  function world(flowers = 0) {
    const scene = new THREE.Scene(), ws = defaultWorld(), scope = createWorldScope(scene);
    if (flowers) bloomBed(ws, flowers, '2026-12-01');
    const flies = new Butterflies(scene, 96, () => 0), persist = vi.fn();
    for (let i = 0; i < 22; i++) flies.add(i, i, 2, '#ffffff');     // the ambient ones
    const bed = createBed(scene, ws, flies, () => 0, scope, persist, () => '2026-12-03');
    const meshes = () => scene.children.filter((o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh && o.name.startsWith('flowerbed'));
    return { scene, ws, scope, flies, persist, bed, meshes };
  }

  it('a bed bloomed before stands open at once, a butterfly over each flower; two draws for all its flowers, no shadow', () => {
    const t = world(4);
    expect(t.bed.debug.state()).toMatchObject({ mark: 4, open: 4, flying: 0 });
    expect(t.meshes()).toHaveLength(2);
    for (const m of t.meshes()) { expect(m.count).toBe(4); expect(m.castShadow).toBe(false); }
    expect(t.flies.flies).toHaveLength(22 + 4);
    expect(world().meshes().every((m) => m.count === 0)).toBe(true);
    t.scope.dispose();
    expect(t.meshes()).toHaveLength(0);
  });

  it('the counted butterflies fly to it, each opens a flower as it lands, then hovers; the mark is stored once the last is open', () => {
    const t = world();
    const ids = Array.from({ length: 6 }, (_, k) => t.flies.add(-1.5, -15.5, 0.45, '#ff4fa3', 1.2));
    t.bed.fly(ids);
    expect(t.bed.debug.state()).toMatchObject({ open: 0, flying: 6 });
    const run = (s: number) => { for (let x = 0; x < s; x += 1 / 30) t.bed.update(1 / 30); };
    run(FLIGHT_S / 2);
    expect(t.bed.debug.state().open).toBe(0);
    // halfway: over the trees between the patch and the gazebo
    const mid = t.flies.flies[ids[0]].home;
    expect(mid.y).toBeGreaterThan(2);
    run(FLIGHT_S / 2 + OPEN_S + 2);
    expect(t.bed.debug.state()).toMatchObject({ open: 6, flying: 0, flown: 6, mark: 6 });
    expect(t.persist).toHaveBeenCalledTimes(1);
    for (const [k, id] of ids.entries()) {
      const b = t.flies.flies[id], at = bedSpot(k);
      expect(b.landed).toBe(false);
      expect(Math.hypot(b.home.x - at.x, b.home.z - at.z)).toBeLessThan(1e-6);
    }
    for (const m of t.meshes()) expect(m.count).toBe(6);
  });
});
