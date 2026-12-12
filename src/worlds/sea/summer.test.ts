// @vitest-environment happy-dom
/** The request of the summer of the sea (./heaps.ts): two heaps of shells, «де більше» and then «на скільки». */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../../game/scope';
import { taskFrame } from '../../game/worldtasks/core';
import { fovFor } from '../../core/renderer';
import { generateHeaps, heapPlaces, heapThings, HEAPS_TOP } from './heaps';
import { showNumberBubblesInWorld } from './number-bubbles';

const hooks = { prompt: vi.fn(), wrong: vi.fn(), hint: vi.fn(), good: vi.fn() };
const open = (level: number, seed: number) => {
  const spec = generateHeaps(level, createRng(`heaps-${level}-${seed}`)), scope = createWorldScope(new THREE.Scene()), things = heapThings(spec);
  const show = showNumberBubblesInWorld(new THREE.Scene(), spec, things, { x: 0, z: 0, facing: 0 }, hooks, { groundY: () => 0, reach: 60, scope });
  return { spec, scope, things, show };
};
const LEVELS = [1, 2, 3, 4, 5];

describe('the numbers of the two heaps', () => {
  it('to level three at most, the difference of the heaps among four numbers, never a zero', () => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < 40; seed++) {
        const s = generateHeaps(level, createRng(`n-${level}-${seed}`)), [a, b] = s.groups;
        expect(Math.max(a, b)).toBeLessThanOrEqual(level === 1 ? 5 : level === 2 ? 8 : 10);
        expect(s.answer).toBe(Math.abs(a - b));
        expect(s.answer).toBeGreaterThan(0);
        expect(s.groups[s.bigger]).toBe(Math.max(a, b));
        expect(s.options).toContain(s.answer);
        expect(s.options).not.toContain(0);
        expect(s.options).toHaveLength(4);
      }
    }
    expect(HEAPS_TOP).toBe(3);
  });

  it('the shells lie column under column, none on another', () => {
    const places = heapPlaces([7, 4]);
    expect(places).toHaveLength(11);
    places.forEach((p, i) => places.forEach((q, j) => { if (i < j) expect(p.at.distanceTo(q.at)).toBeGreaterThan(0.4); }));
    expect(places.filter((p) => p.heap === 0)[0].at.x).toBeCloseTo(places.filter((p) => p.heap === 1)[0].at.x);
  });
});

describe('the request of the two heaps', () => {
  it('the bigger heap by any of its shells, then the question; the other takes nothing', async () => {
    vi.useFakeTimers();
    hooks.prompt.mockClear();
    const { show, scope, spec, things } = open(3, 1);
    expect(hooks.prompt).not.toHaveBeenCalled();
    expect(show.targets()).toHaveLength(spec.groups[0] + spec.groups[1]);
    expect(show.wrong()).toBe(true);
    expect(show.state()).toMatchObject({ moves: 0, wrongs: 1 });
    await vi.advanceTimersByTimeAsync(10_000);
    const last = things.search!.at.map((_, i) => i).filter((i) => things.search!.wanted(i)).pop()!;
    const p = things.object.localToWorld(things.search!.at[last].clone());
    expect(show.tap((q) => q.distanceTo(p) * 1000)).toBe(true);
    expect(hooks.prompt).toHaveBeenCalledWith('sea_summer_more');
    expect(things.at).toHaveLength(spec.answer);
    expect(show.targets()).toHaveLength(spec.options.length);
    show.solve();
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(show.done).resolves.toMatchObject({ solved: true });
    scope.dispose();
    vi.useRealTimers();
  });

  it('the shells and the numbers seen apart in the four sizes', () => {
    for (const [w, h] of [[832, 384], [390, 844], [1280, 720], [1280, 800]]) {
      for (const level of LEVELS) {
        const { show, scope } = open(level, 2);
        const camera = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600), { cam: c } = taskFrame(show, camera);
        camera.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
        camera.lookAt(c.target); camera.updateMatrixWorld();
        const px = (p: THREE.Vector3) => { const q = p.clone().project(camera); return new THREE.Vector2(q.x * w / 2, -q.y * h / 2); };
        const apart = () => { const t = show.targets().map((x) => px(x.pos)); return Math.min(...t.flatMap((a, i) => t.slice(i + 1).map((b) => a.distanceTo(b)))); };
        // any shell stands for its heap: a finger must only never take the other heap for this one
        const shells = show.targets().map((x) => ({ at: px(x.pos), right: x.right }));
        const between = Math.min(...shells.filter((a) => a.right).flatMap((a) => shells.filter((b) => !b.right).map((b) => a.at.distanceTo(b.at))));
        expect(between, `${w}x${h} level ${level}: heaps`).toBeGreaterThan(36);
        const i = show.targets().findIndex((x) => x.right);
        show.tap((q) => (i >= 0 ? q.distanceTo(show.targets()[i].pos) * 1000 : 1e9));
        expect(apart(), `${w}x${h} level ${level}: numbers`).toBeGreaterThan(48);
        show.close();
        scope.dispose();
      }
    }
  });
});
