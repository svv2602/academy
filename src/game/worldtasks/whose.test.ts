// @vitest-environment happy-dom
/**
 * "Whose track is it?" (./whose.ts, the reserve's tracks): the cards hold the animal's print and two others, never the
 * roe's and the boar's together, a look-alike from level 3 where there is one; the show - a wrong card sways and is a
 * mistake on its rung, the second rung rings the sample and pales a wrong card, the third lights the right one, the right
 * card ends it; closed, it ends unsolved and leaves nothing.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import type { Spoken } from '../../core/audio';
import type { Key, SpokenKey } from '../../ui/strings';
import { PRINTS, PRINT_KINDS, printReach } from '../prints';
import { createWorldScope } from '../scope';
import type { TaskHooks } from '../taskviews/panel';
import { TRAIL_ANIMALS, generateWhose, showWhoseInWorld } from './whose';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('the prints of the animals', () => {
  it('each kind has its ovals, no two kinds the same, each within a card', () => {
    const seen = new Set<string>();
    for (const k of PRINT_KINDS) {
      expect(PRINTS[k].length, k).toBeGreaterThan(1);
      seen.add(JSON.stringify(PRINTS[k]));
      expect(printReach(k), k).toBeLessThan(0.2);
    }
    expect(seen.size).toBe(PRINT_KINDS.length);
  });

  it('the squirrel\'s paw of the forest stays as it was: a pad and three toes', () => {
    expect(PRINTS.paw).toEqual([[0, -0.02, 0.07, 0.07], [-0.06, 0.07, 0.03, 0.03], [0, 0.09, 0.03, 0.03], [0.06, 0.07, 0.03, 0.03]]);
  });
});

describe('the cards by level', () => {
  it.each([1, 2, 3, 4, 5])('level %i: three different prints, the animal\'s among them, never the roe and the boar together', (level) => {
    for (const animal of TRAIL_ANIMALS) for (let i = 0; i < 100; i++) {
      const s = generateWhose(level, animal, createRng(`whose-${level}-${animal}-${i}`));
      expect(s.cards).toHaveLength(3);
      expect(new Set(s.cards).size).toBe(3);
      expect(s.cards[s.answer]).toBe(animal);
      expect(s.cards.includes('roe') && s.cards.includes('boar')).toBe(false);
    }
  });

  it('up to level 2 no look-alike of a paw beside the lis; from 3 one is there', () => {
    const paws = (c: readonly string[]) => c.filter((k) => ['badger', 'bear'].includes(k)).length;
    for (let i = 0; i < 50; i++) {
      expect(paws(generateWhose(2, 'lis', createRng(`w2-${i}`)).cards)).toBe(0);
      expect(paws(generateWhose(3, 'lis', createRng(`w3-${i}`)).cards)).toBe(1);
    }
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
const play = (w: { update(t: number): void }, t0: number, s: number) => { for (let t = t0; t <= t0 + s; t += 0.05) w.update(t); return t0 + s + 0.05; };

describe('«Чий це слід?» in the world', () => {
  it('wrong cards are mistakes on their rungs; the second pales a wrong card, the third lights the right one; the right card ends it', async () => {
    const spec = generateWhose(3, 'hare', createRng('whose-show')), { hooks, heard } = listen(), scene = new THREE.Scene();
    const w = showWhoseInWorld(scene, spec, AT, hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    expect(heard.prompts).toEqual(['task_go_2']);
    expect(w.targets()).toHaveLength(3);
    expect(w.targets().filter((x) => x.right)).toHaveLength(1);
    let t = 0;
    for (let k = 1; k <= 3; k++) {
      expect(w.wrong()).toBe(true);
      t = play(w, t, 1);
      await vi.runAllTimersAsync();
      expect(w.state()).toMatchObject({ kind: 'whose', wrongs: k });
    }
    expect(heard.hints).toEqual(['h_simon', 'h2_odd', 'h3_show']);
    t = play(w, t, 0.2);
    const lit = w.targets().filter((x) => x.lit);
    expect(lit).toHaveLength(1);
    expect(lit[0].right).toBe(true);
    const pale = w.cards.filter((c) => ((c.children[2] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString() === '9a9a9a');
    expect(pale).toHaveLength(1);
    expect(pale[0].userData.i).not.toBe(spec.answer);
    w.solve();
    play(w, t, 2);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 3 });
    expect(heard.good).toBe(1);
  });

  it('a tap takes the nearest card on the screen', async () => {
    const spec = generateWhose(1, 'roe', createRng('whose-tap'));
    const w = showWhoseInWorld(new THREE.Scene(), spec, AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    const right = w.cards[spec.answer].getWorldPosition(new THREE.Vector3());
    expect(w.tap((p) => p.distanceTo(right) * 100)).toBe(true);
    play(w, 0, 2);
    await vi.runAllTimersAsync();
    await expect(w.done).resolves.toEqual({ solved: true, wrong: 0 });
  });

  it('closed: ends unsolved and leaves nothing in the scene', async () => {
    const scene = new THREE.Scene();
    const w = showWhoseInWorld(scene, generateWhose(1, 'lis', createRng('whose-close')), AT, listen().hooks, { reach: 60, scope: createWorldScope(new THREE.Scene()) });
    expect(scene.children).toHaveLength(1);
    w.close();
    expect(scene.children).toHaveLength(0);
    await expect(w.done).resolves.toEqual({ solved: false, wrong: 0 });
  });
});
