// @vitest-environment happy-dom
/**
 * The spring of the sea (WORLD-31): the fry of Bulk's request (./fry.ts) and the bubbles with numbers
 * (./number-bubbles.ts).
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fovFor } from '../../core/renderer';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../../game/scope';
import { taskFrame } from '../../game/worldtasks/core';
import { buildSwimmingFry, fryPlaces, fryThings, generateFry } from './fry';
import { showNumberBubblesInWorld } from './number-bubbles';

const LEVELS = [1, 2, 3, 4, 5];
const hooks = { prompt: () => {}, good: () => {}, wrong: () => Promise.resolve() as never, hint: () => Promise.resolve() as never };
const open = (level: number, seed: number, facing = 0.7) => {
  const spec = generateFry(level, createRng(`fry-${level}-${seed}`)), scope = createWorldScope(new THREE.Scene());
  const show = showNumberBubblesInWorld(new THREE.Scene(), spec, fryThings(spec.schools), { x: 0, z: 0, facing }, hooks, { groundY: () => 0, reach: 46, scope });
  return { spec, scope, show };
};

describe('the fry of Bulk\'s request', () => {
  it('the two schools hold as many fry as the answer; above ten one school is a full ten; 2-4 choices with the answer', () => {
    for (const level of [...LEVELS, 8]) {
      for (let seed = 0; seed < 100; seed++) {
        const s = generateFry(level, createRng(`n-${level}-${seed}`));
        expect(s.schools).toHaveLength(2);
        expect(s.schools[0] + s.schools[1]).toBe(s.answer);
        expect(s.answer).toBeLessThanOrEqual(20);
        if (s.answer > 10) expect(s.schools[0]).toBe(10);
        expect(s.options).toContain(s.answer);
        expect(Math.min(...s.options)).toBeGreaterThan(0);
        expect(s.options.length).toBeGreaterThanOrEqual(2);
        expect(s.options.length).toBeLessThanOrEqual(4);
        expect(new Set(s.options).size).toBe(s.options.length);
      }
    }
  });

  it('no fry stands in another\'s place', () => {
    for (const schools of [[3, 2], [5, 5], [10, 10]]) {
      const at = fryPlaces(schools).map((p) => p.at);
      at.forEach((a, i) => at.forEach((b, j) => { if (i < j) expect(a.distanceTo(b), `${schools} ${i} ${j}`).toBeGreaterThan(0.45); }));
    }
  });

  it('a wrong bubble takes nothing; the right one solves the task', async () => {
    vi.useFakeTimers();
    const { show, scope } = open(3, 1);
    expect(show.wrong()).toBe(true);
    show.update(0);
    expect(show.state()).toMatchObject({ moves: 0, wrongs: 1 });
    await vi.advanceTimersByTimeAsync(10_000);
    show.solve();
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(show.done).resolves.toMatchObject({ solved: true, wrong: 1 });
    scope.dispose();
    vi.useRealTimers();
  });

  it('a tap on a bubble takes it and no number stands before another, in the four sizes', () => {
    for (const [w, h] of [[832, 384], [390, 844], [1280, 720], [1280, 800]]) {
      for (const level of LEVELS) {
        const { show, scope } = open(level, 2);
        const camera = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600), { cam: c } = taskFrame(show, camera);
        camera.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
        camera.lookAt(c.target); camera.updateMatrixWorld();
        const px = (p: THREE.Vector3) => { const q = p.clone().project(camera); return new THREE.Vector2(q.x * w / 2, -q.y * h / 2); };
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const discs = show.shown!().map((d) => ({ at: px(d.pos), r: px(d.pos).distanceTo(px(d.pos.clone().addScaledVector(right, d.r))) }));
        discs.forEach((a, i) => discs.forEach((b, j) => { if (i < j) expect(a.at.distanceTo(b.at), `${w}x${h} level ${level}: ${i} ${j}`).toBeGreaterThan(a.r + b.r); }));
        const i = show.targets().findIndex((t) => t.right);
        expect(show.tap((p) => px(p).distanceTo(discs[i].at))).toBe(true);
        expect(show.state(), `${w}x${h} level ${level}`).toMatchObject({ moves: 1, wrongs: 0 });
        show.close();
        scope.dispose();
      }
    }
  });
});

describe('the fry that swim about in the spring', () => {
  it('one mesh over the floor, every fry of every school in it', () => {
    const scene = new THREE.Scene();
    const fry = buildSwimmingFry(scene, [{ x: 0, y: 2, z: 0, r: 2, n: 4 }, { x: 9, y: 2, z: 9, r: 2, n: 3 }], 'fry', () => -1);
    expect(scene.getObjectByName('fry')).toBe(fry.mesh);
    expect(fry.mesh.count).toBe(7);
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    fry.update(3);
    for (let i = 0; i < 7; i++) { fry.mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); expect(p.y).toBeGreaterThan(0.5); }
    fry.dispose();
    expect(scene.getObjectByName('fry')).toBeUndefined();
  });
});
