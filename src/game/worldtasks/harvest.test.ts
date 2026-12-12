// @vitest-environment happy-dom
/** The harvest in the world (WORLD-31 step 6): what each level gives, what stands in the scene, how it is answered. */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../scope';
import { PER_SHEAF, generateHarvest, showHarvestInWorld } from './harvest';

const lines = { ask: 'kakao_harvest_ask', tens: 'sweet_harvest_hint_1', together: 'sweet_harvest_hint_2' } as never;
const hooks = () => ({ prompt: vi.fn(), wrong: vi.fn(() => Promise.resolve()), hint: vi.fn(() => Promise.resolve()), good: vi.fn() });

describe('the harvest (WORLD-31)', () => {
  it('a level gives sheaves of ten and loose ears, the answer among its cards', () => {
    const range: Record<number, [number, number]> = { 1: [11, 15], 2: [11, 15], 3: [11, 15], 4: [11, 15], 5: [11, 20], 6: [20, 50], 7: [11, 99], 8: [20, 99] };
    for (let level = 1; level <= 8; level++) {
      const rng = createRng(`harvest-${level}`);
      for (let i = 0; i < 60; i++) {
        const { n, tens, options, answer } = generateHarvest(level, rng, lines).body;
        const loose = n - tens! * PER_SHEAF;
        expect(n, `level ${level}`).toBeGreaterThanOrEqual(range[level][0]);
        expect(n, `level ${level}`).toBeLessThanOrEqual(range[level][1]);
        expect(tens, `level ${level}`).toBeGreaterThanOrEqual(1);
        expect(loose, `level ${level}`).toBeGreaterThanOrEqual(0);
        expect(loose).toBeLessThanOrEqual(level === 8 ? 19 : 9);
        if (level === 8) expect(loose).toBeGreaterThanOrEqual(10);
        if (level === 6) expect(loose).toBe(0);
        expect(answer).toBe(n);
        expect(options).toContain(n);
        expect(new Set(options).size).toBe(options.length);
        expect(options.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('as many sheaves and ears as told; a wrong card changes nothing, the right one ends it', async () => {
    const scene = new THREE.Scene(), h = hooks(), spec = generateHarvest(7, createRng('harvest-show'), lines);
    const show = showHarvestInWorld(scene, spec, { x: 0, z: 0, facing: 0 }, h as never, { groundY: () => 0, reach: 60, scope: createWorldScope(scene) });
    expect(show.sheaves.count).toBe(spec.body.tens);
    expect(show.ears.count).toBe(spec.body.n - spec.body.tens! * PER_SHEAF);
    expect(show.wrong()).toBe(true);
    expect(show.state()).toMatchObject({ wrongs: 1, moves: 0 });
    expect(show.sheaves.count).toBe(spec.body.tens);
    await Promise.resolve();
    show.close();
    expect(scene.getObjectByName('harvest')).toBeUndefined();
  });
});
