// @vitest-environment happy-dom
/**
 * "The composition of a number" in the world (./compose.ts, WORLD-31: the forest's «Ягоди», the sky's «Годівничка»): the
 * panel's missing addend at levels 1-5 (6-8 as 5); the show is ONE mesh whatever happens (one draw call); the right
 * token hops into the empty container and fills it, a wrong one rocks and goes the way of every task; the hint counts
 * up into the empty container and then again from one; the world's own words of the hint; nothing left once closed.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import type { Spoken } from '../../core/audio';
import type { Key, SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import { missing, type MissingSpec } from '../tasks/missing';
import type { TaskHooks } from '../taskviews/panel';
import { CARD, COMPOSE_TOP_LEVEL, PLAIN_LOOK, generateCompose, showComposeInWorld, type WorldCompose } from './compose';
import { PALETTE } from '../../core/style';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('the task of the show', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('level %i: the missing addend of the level (6-8 played as 5), every number a container holds', (level) => {
    for (let i = 0; i < 300; i++) {
      const s = generateCompose(level, createRng(`compose-${level}-${i}`)), b = s.body;
      expect(s.type).toBe('missing');
      expect(s.level).toBe(Math.min(COMPOSE_TOP_LEVEL, level));
      expect(b.a + b.answer).toBe(b.sum);
      expect(b.a).toBeGreaterThanOrEqual(1);
      expect(b.a).toBeLessThanOrEqual(9);
      expect(b.answer).toBeGreaterThanOrEqual(1);
      expect(b.answer).toBeLessThanOrEqual(9);
      expect(b.sum).toBeLessThanOrEqual(20);
      expect(b.options).toContain(b.answer);
      expect(Math.max(...b.options)).toBeLessThanOrEqual(20);
      expect(missing.answer(s, null, b.answer)).toBe('right');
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
const open = (spec: MissingSpec, hooks: TaskHooks, o: { scene?: THREE.Scene; scope?: ReturnType<typeof createWorldScope>; hints?: SpokenKey[] } = {}) =>
  showComposeInWorld(o.scene ?? new THREE.Scene(), spec, { x: 2, z: 4, facing: 0.4 }, hooks, { groundY: () => 0, reach: 60, scope: o.scope ?? createWorldScope(new THREE.Scene()), look: PLAIN_LOOK, hints: o.hints });
/** A tap exactly on the token of number `n`, far from every other. */
const tapOn = (w: WorldCompose, n: number) => {
  const at = w.choices().find((c) => c.n === n)!.pos;
  return w.tap((v) => (v.distanceTo(at) < 1e-6 ? 0 : 1000));
};
const meshesOf = (scene: THREE.Scene) => { let n = 0; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) n++; }); return n; };

describe('the composition of a number in the world', () => {
  it.each([1, 3, 5])('level %i: one mesh; the right token hops into the empty container, it holds the answer, the task is solved', async (level) => {
    const scene = new THREE.Scene(), spec = generateCompose(level, createRng(`compose-show-${level}`)), { hooks, heard } = listen();
    const w = open(spec, hooks, { scene });
    expect(heard.prompts).toEqual([spec.prompt]);
    expect(meshesOf(scene)).toBe(1);
    expect(w.mesh.castShadow).toBe(false);
    expect(w.choices().map((c) => c.n)).toEqual(spec.body.options);
    expect(w.counts()).toEqual([spec.body.a, 0]);
    expect(tapOn(w, spec.body.answer)).toBe(true);
    for (let t = 0; t <= 1; t += 0.05) w.update(t);
    expect(w.counts()).toEqual([spec.body.a, spec.body.answer]);
    expect(meshesOf(scene)).toBe(1);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 0 });
    expect(heard.good).toBe(1);
    expect(meshesOf(scene)).toBe(0);
  });

  it('"equally" is a + a: the two containers end with as many each', async () => {
    let spec: MissingSpec | null = null;
    for (let i = 0; !spec && i < 500; i++) { const s = generateCompose(3, createRng(`compose-eq-${i}`)); if (s.body.sum === 2 * s.body.a) spec = s; }
    const w = open(spec!, listen().hooks);
    w.solve();
    for (let t = 0; t <= 1; t += 0.05) w.update(t);
    const [l, r] = w.counts();
    expect(l).toBe(r);
  });

  it('a wrong token rocks and stays: "try again", then the count up into the empty container and again from one', async () => {
    const spec = generateCompose(4, createRng('compose-wrong')), { hooks, heard } = listen(), { a, answer } = spec.body;
    const w = open(spec, hooks);
    const wrongN = spec.body.options.find((n) => n !== answer)!;
    tapOn(w, wrongN);
    expect(w.state()).toMatchObject({ kind: 'compose', phase: 'mistake', wrongs: 1 });
    expect(w.choices().find((c) => c.n === wrongN)!.placed).toBe(false);
    await vi.runAllTimersAsync();
    expect(heard.wrong).toBe(1);
    expect(heard.hints).toEqual(['h1_missing']);     // the panel's first rung: count on from the number that is there
    w.update(100);
    expect(w.wrong()).toBe(true);
    await vi.runAllTimersAsync();
    expect(heard.hints).toHaveLength(2);
    heard.numbers.length = 0;
    // the count up: a thing a step, the next number said (a + 1 …), then 1, 2 … again
    for (let t = 100; t <= 100 + 0.75 * (2 * answer + 2); t += 0.05) w.update(t);
    expect(heard.numbers).toEqual([...Array.from({ length: answer }, (_, i) => a + i + 1), ...Array.from({ length: answer }, (_, i) => i + 1)]);
    expect(w.counts()).toEqual([a, 0]);           // the count over, the container empty again until the answer
    w.solve();
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 2 });
  });

  it('the third rung: the right token glows on and off, no other one (LEARN-10)', async () => {
    const spec = generateCompose(5, createRng('compose-third')), { hooks } = listen();
    const w = open(spec, hooks);
    for (let k = 0; k < 3; k++) { w.update(100 + k * 20); expect(w.wrong()).toBe(true); await vi.runAllTimersAsync(); }
    const glow = (n: number) => w.choices().find((c) => c.n === n)!.glow;
    const seen = [0, 0.13, 0.26, 0.39, 0.52].map((dt) => { w.update(200 + dt); return glow(spec.body.answer); });
    expect(Math.max(...seen)).toBeGreaterThan(1.1);
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(0.2);
    for (const n of spec.body.options) if (n !== spec.body.answer) expect(glow(n)).toBe(1);
    expect(w.targets().filter((t) => t.lit).map((t) => t.right)).toEqual([true]);
  });

  it('the world\'s own words of the hint: one a rung in order, the last kept after it', async () => {
    const spec = generateCompose(3, createRng('compose-own')), { hooks, heard } = listen();
    const w = open(spec, hooks, { hints: ['x_hint_1', 'x_hint_2'] as unknown as SpokenKey[] });
    for (let k = 0; k < 3; k++) { w.update(100 + k * 20); w.wrong(); await vi.runAllTimersAsync(); }
    expect(heard.hints).toEqual(['x_hint_1', 'x_hint_2', 'x_hint_2']);
  });

  it('closed: ends unsolved and leaves nothing in the scene; a world left in the middle does not end it', async () => {
    const scene = new THREE.Scene();
    const w = open(generateCompose(2, createRng('compose-close')), listen().hooks, { scene });
    expect(scene.children).toHaveLength(1);
    w.close();
    expect(scene.children).toHaveLength(0);
    await expect(w.done).resolves.toEqual({ solved: false, wrong: 0 });
    const scope = createWorldScope(new THREE.Scene());
    const w2 = open(generateCompose(2, createRng('compose-left')), listen().hooks, { scope });
    let ended = false;
    void w2.done.then(() => { ended = true; });
    w2.solve(); scope.dispose();
    await vi.advanceTimersByTimeAsync(5000);
    expect(ended).toBe(false);
  });
});

describe('the numbers read under the bloom (the gate of 2026-12-12: pale numbers over a near-white card at q2)', () => {
  it('the card under a number is below the bloom threshold, unlit; the number is the game ink, far darker', () => {
    const lum = (hex: string) => { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };
    expect(lum(CARD)).toBeLessThan(0.8);          // linear: the renderer's bloom threshold is 0.9 (src/core/renderer.ts)
    expect(lum(PALETTE.ink)).toBeLessThan(0.05);
    expect(lum(CARD) / lum(PALETTE.ink)).toBeGreaterThan(20);
  });
});
