// @vitest-environment happy-dom
/**
 * "The flock" in the world (./flock.ts, WORLD-31: the sky's spring «Шпаківня» and autumn «Відліт птахів»): the panel's
 * addition and taking away at levels 1-5 (6-8 as 5); ONE mesh whatever happens; the spring's wedge is counted and goes
 * into the birdhouse, then its newcomers land on the perch; the autumn's wedge is counted, its landed ones sit on the perch and the rest fly on out of sight - the right token
 * is a number never in sight; the hint's count goes over the very birds of the panel's step (the autumn's come back for
 * it); nothing left once closed.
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
      // the autumn: as many on the perch as flown on would tell the answer
      if (s.type === 'sub') expect(s.body.gone).not.toBe(s.body.answer);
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
    expect(w.inSight()).toBe(spec.type === 'add' ? spec.body.a : spec.body.total);
    expect(meshesOf(scene)).toBe(1);
    expect(w.mesh.castShadow).toBe(false);
    expect(w.choices().map((c) => c.n)).toEqual(spec.body.options);
    const b = spec.body as AddSpec['body'] & SubSpec['body'];
    expect(w.counts()).toEqual(kind === 'add' ? { perch: b.b, air: b.a } : { perch: b.gone, air: b.total - b.gone });
    expect(w.settled()).toBe(false);
    play(w, 0, 20);
    expect(w.settled()).toBe(true);
    // the autumn: only the birds on the perch in sight, the wedge's number on its card; the answer is neither
    // in sight: the birds on the perch only (the spring's wedge in the house, the autumn's flown on), the wedge counted aloud
    expect(w.inSight()).toBe(kind === 'add' ? b.b : b.gone);
    expect(heard.numbers).toEqual(Array.from({ length: kind === 'add' ? b.a : b.total }, (_, i) => i + 1));
    expect(tapOn(w, spec.body.answer)).toBe(true);
    play(w, 20, 21);
    expect(meshesOf(scene)).toBe(1);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 0 });
    expect(heard.good).toBe(1);
    expect(meshesOf(scene)).toBe(0);
  });

  it('the spring: the wedge is counted, goes into the house; only then the newcomers come and land on the perch', () => {
    const spec = find('add', 3, (s) => s.type === 'add' && s.body.a >= 2), { hooks } = listen();
    const w = open(spec, hooks), b = spec.body as AddSpec['body'];
    const counted = b.a * 0.5, housed = (b.a - 1) * 0.15 + 1.2;
    play(w, 0, counted - 0.2);
    expect(w.inSight()).toBe(b.a);
    play(w, counted - 0.15, counted + housed + 0.15);
    // all in the house, no newcomer yet: no bird to count
    expect(w.inSight()).toBe(0);
    expect(w.settled()).toBe(false);
    play(w, counted + housed + 0.2, counted + housed + 20);
    expect(w.inSight()).toBe(b.b);
    expect(w.settled()).toBe(true);
  });

  it('the autumn: the wedge is counted first, then the landed ones go down and the rest fly up and away', () => {
    const spec = find('sub', 3, (s) => s.type === 'sub' && s.body.total - s.body.gone >= 2), { hooks } = listen();
    const w = open(spec, hooks), b = spec.body as SubSpec['body'];
    play(w, 0, b.total * 0.5 - 0.2);
    // still counting: every bird in the air
    expect(w.inSight()).toBe(b.total);
    expect(w.shown!().length).toBe(b.total);
    play(w, b.total * 0.5 - 0.15, b.total * 0.5 + 20);
    expect(w.settled()).toBe(true);
    expect(w.shown!()).toEqual([]);
  });

  it('a question of the world\'s own is asked instead of the panel\'s', () => {
    const { hooks, heard } = listen();
    showFlockInWorld(new THREE.Scene(), generateFlock('sub', 2, createRng('flock-q')), { x: 0, z: 0, facing: 0 }, hooks, { groundY: () => 0, reach: 60, scope: createWorldScope(new THREE.Scene()), look: PLAIN_FLOCK, question: 'resident_q' as Key });
    expect(heard.prompts).toEqual(['resident_q']);
  });

  it('a wrong token: rocks, stays, the mistake goes its course; the task waits for the right one', async () => {
    const spec = generateFlock('sub', 3, createRng('flock-wrong')), { hooks, heard } = listen();
    const w = open(spec, hooks);
    play(w, 0, 12);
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
    // the autumn: the birds that flew on, back in their places - from 1, or on from those on the perch
    ['sub', 2, 'countAloud', (s: SubSpec['body']) => Array.from({ length: s.total - s.gone }, (_, i) => i + 1)],
    ['sub', 4, 'countOn', (s: SubSpec['body']) => Array.from({ length: s.total - s.gone }, (_, i) => s.gone + i + 1)],
  ] as [FlockKind, number, string, (b: never) => number[]][])('%s, level %i: the second mistake counts (%s) over the very birds, the numbers said', async (kind, level, _step, expected) => {
    const spec = generateFlock(kind, level, createRng(`flock-count-${kind}-${level}`)), { hooks, heard } = listen();
    const w = open(spec, hooks);
    play(w, 0, 20);
    let t = 20;
    // the autumn's wedge was counted aloud before it split: those numbers are not the hint's
    const before = heard.numbers.length;
    for (let m = 0; m < 2; m++) { expect(w.wrong()).toBe(true); await vi.advanceTimersByTimeAsync(3000); }
    play(w, t, t + 20); t += 20;
    const want = expected(spec.body as never);
    expect(heard.numbers.slice(before)).toEqual(want);
    expect(w.counted()).toEqual(want);
    if (kind === 'sub') expect(w.inSight()).toBe((spec.body as SubSpec['body']).total);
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
