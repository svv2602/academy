// @vitest-environment happy-dom
/**
 * "The flock" in the world (./flock.ts, WORLD-31: the sky's spring «Шпаківня» and autumn «Відліт птахів»): the panel's
 * addition and taking away at levels 1-5 (6-8 as 5); ONE mesh whatever happens; the spring's newcomers land on the
 * perch, the autumn's landed ones leave the flock in the air; the right token is the birds on the perch (`add`) or in the
 * air (`sub`); the hint's count goes over the very birds of the panel's step; nothing left once closed.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import type { Spoken } from '../../core/audio';
import type { Key, SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import type { AddSpec } from '../tasks/add';
import type { SubSpec } from '../tasks/sub';
import type { TaskHooks } from '../taskviews/panel';
import { FLOCK_TOP_LEVEL, PLAIN_FLOCK, ROW, generateFlock, showFlockInWorld, type FlockKind, type FlockSpec, type WorldFlock } from './flock';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('the task of the show', () => {
  it.each([['add', 1], ['add', 3], ['add', 5], ['add', 8], ['sub', 1], ['sub', 4], ['sub', 5], ['sub', 7]] as [FlockKind, number][])('%s, level %i: the panel\'s task of the level (6-8 played as 5), every bird on the perch', (kind, level) => {
    for (let i = 0; i < 300; i++) {
      const s = generateFlock(kind, level, createRng(`flock-${kind}-${level}-${i}`));
      expect(s.type).toBe(kind);
      expect(s.level).toBe(Math.min(FLOCK_TOP_LEVEL, level));
      const all = s.type === 'add' ? s.body.a + s.body.b : s.body.total;
      expect(all).toBeLessThanOrEqual(4 * ROW);
      expect(s.body.answer).toBe(s.type === 'add' ? s.body.a + s.body.b : s.body.total - s.body.gone);
      expect(s.body.options).toContain(s.body.answer);
      expect(Math.max(...s.body.options)).toBeLessThanOrEqual(20);
    }
  });
});

function listen() {
  const heard = { prompts: [] as Key[], hints: [] as SpokenKey[], numbers: [] as number[], wrong: 0, good: 0 };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, number: (n) => { heard.numbers.push(n); }, good: () => { heard.good++; },
    wrong: () => { heard.wrong++; return quick(); }, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}
const open = (spec: FlockSpec, hooks: TaskHooks, o: { scene?: THREE.Scene; hints?: SpokenKey[] } = {}) =>
  showFlockInWorld(o.scene ?? new THREE.Scene(), spec, { x: 2, z: 4, facing: 0.4 }, hooks, { groundY: () => 0, reach: 60, scope: createWorldScope(new THREE.Scene()), look: PLAIN_FLOCK, hints: o.hints });
const tapOn = (w: WorldFlock, n: number) => {
  const at = w.choices().find((c) => c.n === n)!.pos;
  return w.tap((v) => (v.distanceTo(at) < 1e-6 ? 0 : 1000));
};
const meshesOf = (scene: THREE.Scene) => { let n = 0; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
const play = (w: WorldFlock, from: number, to: number) => { for (let t = from; t <= to + 1e-9; t += 0.05) w.update(t); };
/** A task of `kind` at `level` with the numbers asked for. */
function find(kind: FlockKind, level: number, ok: (s: FlockSpec) => boolean): FlockSpec {
  for (let i = 0; i < 2000; i++) { const s = generateFlock(kind, level, createRng(`flock-find-${kind}-${i}`)); if (ok(s)) return s; }
  throw new Error('no such task');
}

describe('the flock in the world', () => {
  it.each([['add', 1], ['add', 5], ['sub', 2], ['sub', 5]] as [FlockKind, number][])('%s, level %i: one mesh; the birds come to their places; the right token, solved', async (kind, level) => {
    const scene = new THREE.Scene(), spec = generateFlock(kind, level, createRng(`flock-show-${kind}-${level}`)), { hooks, heard } = listen();
    const w = open(spec, hooks, { scene });
    expect(heard.prompts).toEqual([spec.prompt]);
    expect(meshesOf(scene)).toBe(1);
    expect(w.mesh.castShadow).toBe(false);
    expect(w.choices().map((c) => c.n)).toEqual(spec.body.options);
    const b = spec.body as AddSpec['body'] & SubSpec['body'];
    expect(w.counts()).toEqual(kind === 'add' ? { perch: b.a + b.b, air: 0 } : { perch: b.gone, air: b.total - b.gone });
    expect(w.settled()).toBe(false);
    play(w, 0, 10);
    expect(w.settled()).toBe(true);
    expect(tapOn(w, spec.body.answer)).toBe(true);
    play(w, 10, 11);
    expect(meshesOf(scene)).toBe(1);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 0 });
    expect(heard.good).toBe(1);
    expect(meshesOf(scene)).toBe(0);
  });

  it('the spring: the newcomers land on the perch beside those already there, high in the air before', () => {
    const spec = generateFlock('add', 2, createRng('flock-land')), { hooks } = listen();
    const w = open(spec, hooks);
    const ys = () => { const p = w.mesh.geometry.getAttribute('position') as THREE.BufferAttribute; let top = -Infinity; for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i)); return top; };
    w.update(0);
    const before = ys();
    play(w, 0, 10);
    expect(before).toBeGreaterThan(1.7);
    expect(ys()).toBeLessThan(1.45);
  });

  it('a wrong token: rocks, stays, the mistake goes its course; the task waits for the right one', async () => {
    const spec = generateFlock('sub', 3, createRng('flock-wrong')), { hooks, heard } = listen();
    const w = open(spec, hooks);
    play(w, 0, 6);
    expect(w.wrong()).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    expect(heard.wrong).toBe(1);
    expect(w.state()).toMatchObject({ kind: 'flock', wrongs: 1, moves: 0, phase: 'input' });
    expect(w.choices().filter((c) => c.placed)).toEqual([]);
    w.solve();
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 1 });
  });

  it.each([
    ['add', 2, 'countAloud', (s: AddSpec['body']) => Array.from({ length: s.a + s.b }, (_, i) => i + 1)],
    ['add', 4, 'countOn', (s: AddSpec['body']) => Array.from({ length: s.b }, (_, i) => s.a + i + 1)],
    ['sub', 2, 'countAloud', (s: SubSpec['body']) => Array.from({ length: s.total - s.gone }, (_, i) => i + 1)],
    ['sub', 4, 'countOn', (s: SubSpec['body']) => Array.from({ length: s.gone }, (_, i) => s.total - s.gone + i + 1)],
  ] as [FlockKind, number, string, (b: never) => number[]][])('%s, level %i: the second mistake counts (%s) over the very birds, the numbers said', async (kind, level, _step, expected) => {
    const spec = generateFlock(kind, level, createRng(`flock-count-${kind}-${level}`)), { hooks, heard } = listen();
    const w = open(spec, hooks);
    play(w, 0, 8);
    let t = 8;
    for (let m = 0; m < 2; m++) { expect(w.wrong()).toBe(true); await vi.advanceTimersByTimeAsync(3000); }
    play(w, t, t + 20); t += 20;
    const want = expected(spec.body as never);
    expect(heard.numbers).toEqual(want);
    expect(w.counted()).toEqual(want);
    // the third: the right token glows, only it
    expect(w.wrong()).toBe(true);
    await vi.advanceTimersByTimeAsync(3000);
    play(w, t, t + 0.5);
    expect(w.targets().filter((x) => x.lit).map((x) => x.right)).toEqual([true]);
    expect(w.counted()).toEqual([]);
  });

  it('the world\'s own words of the hint, one a rung, the last kept', async () => {
    const spec = find('add', 2, (s) => s.body.options.length >= 4), { hooks, heard } = listen();
    const w = open(spec, hooks, { hints: ['flock_hint_1' as SpokenKey, 'flock_hint_2' as SpokenKey] });
    play(w, 0, 6);
    for (let m = 0; m < 3; m++) { expect(w.wrong()).toBe(true); await vi.advanceTimersByTimeAsync(3000); }
    expect(heard.hints).toEqual(['flock_hint_1', 'flock_hint_2', 'flock_hint_2']);
  });

  it('closed: unsolved, nothing left in the scene', async () => {
    const scene = new THREE.Scene(), { hooks } = listen();
    const w = open(generateFlock('add', 3, createRng('flock-close')), hooks, { scene });
    play(w, 0, 2);
    w.close();
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: false, wrong: 0 });
    expect(meshesOf(scene)).toBe(0);
  });

  it('draws no random numbers: the same task builds the same mesh', () => {
    const spec = generateFlock('sub', 4, createRng('flock-same')), { hooks } = listen();
    const a = open(spec, hooks), b = open(spec, hooks);
    play(a, 0, 3); play(b, 0, 3);
    expect(Array.from((a.mesh.geometry.getAttribute('position') as THREE.BufferAttribute).array)).toEqual(Array.from((b.mesh.geometry.getAttribute('position') as THREE.BufferAttribute).array));
  });
});
