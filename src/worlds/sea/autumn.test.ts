// @vitest-environment happy-dom
/**
 * The autumn of the sea (WORLD-31): the request after the storm (./storm.ts) with the bubbles of numbers
 * (./number-bubbles.ts) - the crab's things found first, then "how many are still lost".
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fovFor } from '../../core/renderer';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../../game/scope';
import { taskFrame } from '../../game/worldtasks/core';
import { showNumberBubblesInWorld } from './number-bubbles';
import { findPlaces, generateStorm, stormThings } from './storm';

const LEVELS = [1, 2, 3, 4, 5];
const hooks = { prompt: vi.fn(), good: () => {}, wrong: () => Promise.resolve() as never, hint: () => Promise.resolve() as never };
const open = (level: number, seed: number) => {
  const spec = generateStorm(level, createRng(`storm-${level}-${seed}`)), scope = createWorldScope(new THREE.Scene()), things = stormThings(spec);
  const show = showNumberBubblesInWorld(new THREE.Scene(), spec, things, { x: 0, z: 0, facing: 0.7 }, hooks, { groundY: () => 0, reach: 46, scope });
  return { spec, scope, show, things };
};

describe('the numbers of the storm', () => {
  it('three to six things to find within the level of taking away; the answer among 2-4 choices, no zero', () => {
    const top = [5, 8, 10, 18, 14];
    for (const level of LEVELS) {
      for (let seed = 0; seed < 200; seed++) {
        const s = generateStorm(level, createRng(`n-${level}-${seed}`)), why = `level ${level} ${s.total} - ${s.lost}`;
        expect(s.lost, why).toBeGreaterThanOrEqual(3);
        expect(s.lost, why).toBeLessThanOrEqual(6);
        expect(s.total, why).toBeLessThanOrEqual(top[level - 1]);
        expect(s.answer, why).toBe(s.total - s.lost);
        expect(s.answer, why).toBeGreaterThan(0);
        if (level === 4) expect(s.total - 10, why).toBeGreaterThanOrEqual(s.lost);       // no crossing the ten
        if (level === 5) expect(s.total - s.lost, why).toBeLessThan(10);                 // across it
        expect(s.options, why).toContain(s.answer);
        expect(Math.min(...s.options), why).toBeGreaterThan(0);
        expect(findPlaces(s.lost, s.total).filter((p) => p.wanted), why).toHaveLength(s.lost);
      }
    }
  });
});

describe('the request after the storm', () => {
  it('the things first, then the question; litter takes nothing; a place for every thing he had', async () => {
    vi.useFakeTimers();
    hooks.prompt.mockClear();
    const { show, scope, spec, things } = open(3, 1);
    expect(hooks.prompt).not.toHaveBeenCalled();
    expect(show.targets()).toHaveLength(9);
    expect(show.shown!()).toHaveLength(0);
    expect(things.at).toHaveLength(spec.total);
    expect(show.wrong()).toBe(true);
    expect(show.state()).toMatchObject({ moves: 0, wrongs: 1 });
    await vi.advanceTimersByTimeAsync(10_000);
    for (let n = 0; n < spec.lost; n++) {
      const i = things.search!.at.findIndex((_, k) => things.search!.wanted(k) && !things.search!.taken(k));
      const p = things.object.localToWorld(things.search!.at[i].clone());
      expect(show.tap((q) => q.distanceTo(p) * 1000)).toBe(true);
    }
    expect(hooks.prompt).toHaveBeenCalledWith(spec.prompt);
    expect(things.at).toHaveLength(spec.answer);
    expect(show.targets()).toHaveLength(spec.options.length);
    show.solve();
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(show.done).resolves.toMatchObject({ solved: true });
    scope.dispose();
    vi.useRealTimers();
  });

  it('solved at once by the walkthrough\'s door; the things and the numbers seen apart in the four sizes', () => {
    for (const [w, h] of [[832, 384], [390, 844], [1280, 720], [1280, 800]]) {
      for (const level of LEVELS) {
        const { show, scope } = open(level, 2);
        const camera = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600), { cam: c } = taskFrame(show, camera);
        camera.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
        camera.lookAt(c.target); camera.updateMatrixWorld();
        const px = (p: THREE.Vector3) => { const q = p.clone().project(camera); return new THREE.Vector2(q.x * w / 2, -q.y * h / 2); };
        const things = show.targets().map((t) => px(t.pos));
        things.forEach((a, i) => things.forEach((b, j) => { if (i < j) expect(a.distanceTo(b), `${w}x${h} level ${level}: ${i} ${j}`).toBeGreaterThan(40); }));
        show.solve();
        expect(show.state().moves, `level ${level}`).toBeGreaterThanOrEqual(4);
        show.close();
        scope.dispose();
      }
    }
  });
});
