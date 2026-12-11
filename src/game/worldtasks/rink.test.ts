// @vitest-environment happy-dom
/**
 * "The rink" (./rink.ts, WORLD-36), by its card's acceptance: the field's way exists with the level's arrows, the holes
 * and drifts lie off it, a drift stands right behind the fish, with no arrow he never stops at the fish; the show - a tap
 * turns an arrow, a launch that misses brings him back with the arrows staying and counts a mistake, the hint lights the
 * way and then the next right arrow, the way made solves it; the arrows are its middle.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import type { Spoken } from '../../core/audio';
import type { Key, SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import type { TaskHooks } from '../taskviews/panel';
import { RINK_BY_LEVEL, WALK_MISTAKES, generateRink, showRinkInWorld, slide, type WorldRink } from './rink';
import { STEP, cellKey } from './winds';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('the field of the rink by level (WORLD-36)', () => {
  it.each([1, 2, 3, 4, 5])('level %i: the way with the level\'s arrows; holes and drifts off it; a drift behind the fish; no arrow, no fish', (level) => {
    const by = RINK_BY_LEVEL[level];
    for (let i = 0; i < 300; i++) {
      const s = generateRink(level, createRng(`rink-${level}-${i}`));
      expect(s.n).toBe(by.n);
      expect(s.start[0]).toBe(0);
      expect(s.solution).toHaveLength(by.arrows);
      expect(s.holes).toHaveLength(by.holes);
      expect(s.drifts).toHaveLength(1 + by.drifts);
      const way = s.path.map(cellKey);
      expect(new Set(way).size).toBe(way.length);
      for (const c of [...s.holes, ...s.drifts]) expect(way).not.toContain(cellKey(c));
      expect(new Set([...s.holes, ...s.drifts].map(cellKey)).size).toBe(s.holes.length + s.drifts.length);
      const last = s.solution[s.solution.length - 1].dir, behind = [s.fish[0] + STEP[last][0], s.fish[1] + STEP[last][1]] as const;
      expect(s.drifts.map(cellKey)).toContain(cellKey([behind[0], behind[1]]));
      const arrows = new Map(s.solution.map((x) => [cellKey(x.cell), x.dir] as const));
      expect(slide(s, arrows)).toEqual({ cells: s.path, end: 'fish' });
      expect(slide(s, new Map()).end).not.toBe('fish');
    }
  });

  it('the same seed lays the same field (the world keeps the seed, not the field)', () => {
    expect(generateRink(4, createRng('rink-same'))).toEqual(generateRink(4, createRng('rink-same')));
  });
});

function listen() {
  const heard = { prompts: [] as Key[], hints: [] as SpokenKey[], wrong: 0, good: 0 };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, number: () => {}, good: () => { heard.good++; },
    wrong: () => { heard.wrong++; return quick(); }, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}
const AT = { x: 0, z: 0, y: 0, facing: 0 };
const play = (w: WorldRink, t0: number, s: number) => { for (let t = t0; t <= t0 + s; t += 0.05) w.update(t); return t0 + s + 0.05; };

describe('the rink in the world', () => {
  it('a tap turns an arrow round its headings; a launch that misses brings him back, the arrows staying; the hint lights the way, then the next right arrow', async () => {
    const spec = generateRink(3, createRng('rink-show')), { hooks, heard } = listen(), scene = new THREE.Scene();
    let missed = 0;
    const w = showRinkInWorld(scene, spec, AT, hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()), missed: () => { missed++; } });
    expect(heard.prompts).toEqual(['task_go_2']);
    const c = spec.solution[0].cell;
    w.turn(c); expect(w.arrows.get(cellKey(c))).toBe(0);
    w.turn(c); w.turn(c); w.turn(c); expect(w.arrows.get(cellKey(c))).toBe(3);
    w.turn(c); expect(w.arrows.has(cellKey(c))).toBe(false);
    // the start, the fish, the drifts and the holes take no arrow
    for (const f of [spec.start, spec.fish, ...spec.drifts, ...spec.holes]) { w.turn(f); expect(w.arrows.has(cellKey(f))).toBe(false); }
    w.turn(c);
    const home = w.slider.position.clone();
    let t = 0;
    expect(w.wrong()).toBe(true);
    t = play(w, t, 8);
    await vi.runAllTimersAsync();
    expect(w.state()).toMatchObject({ kind: 'rink', wrongs: 1 });
    expect(missed).toBe(1);
    expect(w.slider.position.distanceTo(home), 'he is back at his place').toBeLessThan(1e-6);
    expect(w.arrows.has(cellKey(c))).toBe(true);
    expect(heard.hints).toEqual(['h_simon']);
    expect(w.wrong()).toBe(true);
    t = play(w, t, 8);
    await vi.runAllTimersAsync();
    expect(heard.hints).toEqual(['h_simon', 'h3_show']);
    const lit = () => w.targets().filter((x) => x.lit);
    t = play(w, t, 0.2);
    expect(lit()).toEqual([]);
    const glowing = () => { let n = 0; scene.traverse((m) => { if (((m as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined)?.color?.getHexString() === 'ffd98a') n++; }); return n; };
    expect(glowing(), 'the way, faintly').toBe(spec.path.length);
    expect(w.wrong()).toBe(true);
    t = play(w, t, 8);
    await vi.runAllTimersAsync();
    expect(heard.hints).toEqual(['h_simon', 'h3_show', 'h3_show']);
    t = play(w, t, 0.2);
    expect(lit().length).toBe(1);
    expect(lit()[0].right).toBe(true);
    expect(w.progress().length % 3).toBe(0);
    w.solve();
    play(w, t, 10);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 3 });
    expect(heard.good).toBe(1);
    expect(heard.wrong).toBe(3);
  });

  it('into a hole: a mistake too, and he comes back', async () => {
    // a field whose first turn has a hole straight ahead of it: with no arrow he slides into it
    let spec = generateRink(2, createRng('rink-hole-0'));
    for (let i = 1; slide(spec, new Map()).end !== 'hole'; i++) spec = generateRink(2, createRng(`rink-hole-${i}`));
    const w = showRinkInWorld(new THREE.Scene(), spec, AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    const home = w.slider.position.clone();
    w.go();
    play(w, 0, 8);
    await vi.runAllTimersAsync();
    expect(w.state()).toMatchObject({ wrongs: 1 });
    expect(w.slider.position.distanceTo(home)).toBeLessThan(1e-6);
  });

  it('the walkthrough makes one wrong launch (the card\'s acceptance asks for one)', () => {
    expect(WALK_MISTAKES).toBe(1);
  });

  it('each launch says its words, once a launch', () => {
    let launched = 0;
    const w = showRinkInWorld(new THREE.Scene(), generateRink(1, createRng('rink-launch')), AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()), launch: () => { launched++; } });
    w.go();
    expect(launched).toBe(1);
  });

  it('opened with a middle kept, its arrows are on the field; each turn hands the arrows to be kept', () => {
    const spec = generateRink(4, createRng('rink-kept')), s = spec.solution[0];
    const kept: (readonly number[])[] = [];
    const w = showRinkInWorld(new THREE.Scene(), spec, AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()), kept: [s.cell[0], s.cell[1], s.dir], keep: (p) => { kept.push(p); } });
    expect(w.arrows.get(cellKey(s.cell))).toBe(s.dir);
    expect(w.state().progress).toEqual([s.cell[0], s.cell[1], s.dir]);
    w.turn(spec.solution[1].cell);
    expect(kept.at(-1)).toEqual([s.cell[0], s.cell[1], s.dir, spec.solution[1].cell[0], spec.solution[1].cell[1], 0]);
  });

  it('closed: ends unsolved and leaves nothing in the scene', async () => {
    const scene = new THREE.Scene();
    const w = showRinkInWorld(scene, generateRink(1, createRng('rink-close')), AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    expect(scene.children).toHaveLength(1);
    w.close();
    expect(scene.children).toHaveLength(0);
    await expect(w.done).resolves.toEqual({ solved: false, wrong: 0 });
  });
});
