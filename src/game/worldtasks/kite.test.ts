// @vitest-environment happy-dom
/**
 * «Хвіст змія» (./kite.ts, WORLD-31, the sky's summer): the panel's pattern at every level, every value of it a bow with
 * its paint (a knot of as many bows on level 4, a figure on level 5); the tail one mesh; a wrong bow rocks and is counted,
 * the right one goes onto the tail and the task is solved; the hints' acts; nothing left once closed.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import type { Spoken } from '../../core/audio';
import type { Key, SpokenKey } from '../../ui/strings';
import { createWorldScope } from '../scope';
import type { TaskHooks } from '../taskviews/panel';
import type { WorldChoices } from './clock';
import { KITE_TOP_LEVEL, bowGeometry, bowsOf, generateKite, kiteGeometry, showKiteInWorld } from './kite';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

function listen() {
  const heard = { prompts: [] as Key[], hints: [] as SpokenKey[], wrong: 0, good: 0 };
  const quick = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = {
    prompt: (k) => { heard.prompts.push(k); }, number: () => {}, good: () => { heard.good++; },
    wrong: () => { heard.wrong++; return quick(); }, hint: (k) => { heard.hints.push(k); return quick(); },
  };
  return { hooks, heard };
}
const AT = { x: 1, z: 2, y: 0.5, facing: Math.PI };
const play = (w: WorldChoices, t0: number, s: number) => { for (let t = t0; t <= t0 + s; t += 0.05) w.update(t); };
const tapOn = (w: WorldChoices, v: string) => {
  const c = w.choices.find((x) => x.userData.v === v)!;
  return w.tap((p) => (Math.hypot(p.x - c.position.x, p.z - c.position.z) < 1e-6 ? 0 : 1000));
};

describe('the descriptions of the kite\'s tail', () => {
  it.each([1, 2, 3, 4, 5, 6])('pattern level %i: the panel\'s of its level (at most 5), every value a bow with its paint', (level) => {
    for (let i = 0; i < 100; i++) {
      const s = generateKite(level, createRng(`kite-${level}-${i}`));
      expect(s.level).toBe(Math.min(KITE_TOP_LEVEL, level));
      expect(s.body.options).toHaveLength(3);
      expect(s.body.options).toContain(s.body.answer);
      for (const v of [...s.body.row, ...s.body.options]) {
        const b = bowsOf(v, s.level);
        expect(b.paint, v).not.toBe('#cccccc');
        expect(b.n).toBe(s.level === 4 ? [...v].length : 1);
        expect(b.shape).toBe(s.level >= 5 ? v.split(' ')[1] : 'bow');
      }
    }
  });

  it('the same seed gives the same task: the show draws no random number of its own', () => {
    expect(generateKite(5, createRng('same'))).toEqual(generateKite(5, createRng('same')));
  });

  it('a bow of every shape and the kite are small meshes of vertex colours', () => {
    for (const shape of ['bow', 'circle', 'triangle', 'square'] as const) {
      const g = bowGeometry({ paint: '#e0473c', shape });
      expect(g.getAttribute('color')).toBeDefined();
      expect(g.getAttribute('position').count / 3).toBeLessThan(200);
    }
    expect(kiteGeometry().getAttribute('position').count / 3).toBeLessThan(200);
  });
});

describe('the kite\'s tail in the world', () => {
  it('the tail is one mesh: the kite, the string and the bows; the choices one mesh each', () => {
    const scene = new THREE.Scene();
    const w = showKiteInWorld(scene, generateKite(3, createRng('one-mesh')), AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    const meshes: THREE.Mesh[] = [];
    scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    // the tail, the bare place's ring, the hint's light, three choices
    expect(meshes).toHaveLength(6);
    expect(meshes.filter((m) => m.name === 'kite-tail')).toHaveLength(1);
    w.close();
  });

  it.each([2, 4, 5])('level %i: a wrong bow rocks and is counted, the right one goes onto the tail and the task is solved', async (level) => {
    const spec = generateKite(level, createRng(`kite-show-${level}`)), { hooks, heard } = listen();
    const w = showKiteInWorld(new THREE.Scene(), spec, AT, hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    expect(heard.prompts).toEqual(['t_pattern']);
    expect(w.choices.map((c) => c.userData.v)).toEqual(spec.body.options);
    expect(w.targets().filter((x) => x.right)).toHaveLength(1);
    tapOn(w, spec.body.options.find((c) => c !== spec.body.answer)!);
    expect(w.state()).toMatchObject({ kind: 'kite', phase: 'mistake', wrongs: 1 });
    await vi.runAllTimersAsync();
    expect(heard.wrong).toBe(1);
    expect(heard.hints).toHaveLength(1);
    tapOn(w, spec.body.answer);
    play(w, 0, 1);
    expect(w.placed).toBe(true);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 1 });
    expect(heard.good).toBe(1);
  });

  it.each([[4, ['h1_pattern_grow', 'h2_pattern_grow']], [5, ['h1_pattern_two', 'h2_pattern_two']], [2, ['h_pattern', 'h2_pattern']]] as const)(
    'level %i: the hints are the panel\'s rungs', async (level, keys) => {
      const { hooks, heard } = listen();
      const w = showKiteInWorld(new THREE.Scene(), generateKite(level, createRng(`kite-hint-${level}`)), AT, hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
      for (let i = 0; i < 2; i++) { w.wrong(); await vi.runAllTimersAsync(); play(w, i * 2, 1.5); }
      expect(heard.hints).toEqual(keys);
      w.close();
    });

  it('closed: ends unsolved and leaves nothing in the scene', async () => {
    const scene = new THREE.Scene();
    const w = showKiteInWorld(scene, generateKite(1, createRng('kite-close')), AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    expect(scene.children).toHaveLength(1);
    w.close();
    expect(scene.children).toHaveLength(0);
    await expect(w.done).resolves.toEqual({ solved: false, wrong: 0 });
  });
});
