// @vitest-environment happy-dom
/** The harvest in the world (WORLD-31 step 6): what each level gives, what stands in the scene, how it is answered. */
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../scope';
import { PER_SHEAF, cardFontSize, generateHarvest, showHarvestInWorld } from './harvest';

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

  it('no sheaf stands right behind one of the row before it', () => {
    for (const upright of [false, true]) for (let tens = 1; tens <= 9; tens++) {
      const spec = generateHarvest(7, createRng('harvest-rows'), lines), scene = new THREE.Scene();
      spec.body.tens = tens; spec.body.n = tens * PER_SHEAF + 3;
      const show = showHarvestInWorld(scene, spec, { x: 0, z: 0, facing: 0 }, hooks() as never, { groundY: () => 0, reach: 60, scope: createWorldScope(scene), upright });
      const m = new THREE.Matrix4();
      const at = Array.from({ length: tens }, (_, i) => { show.sheaves.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); });
      for (const a of at) for (const b of at) {
        const behind = b.z - a.z;
        if (behind > 0.5 && behind < 1) expect(Math.abs(b.x - a.x), `${tens} sheaves, upright ${upright}`).toBeGreaterThan(0.3);
      }
      show.close();
    }
  });

  it('a number of three digits fits its card; two rows of loose ears do not touch', () => {
    // a digit of the game's font is under 0.65 of its size wide; the card is 116 px of the label's 128
    for (let n = 1; n <= 100; n++) expect(String(n).length * 0.65 * cardFontSize(n), `${n}`).toBeLessThan(108);
    const spec = generateHarvest(8, createRng('harvest-ears'), lines), scene = new THREE.Scene();
    spec.body.tens = 1; spec.body.n = PER_SHEAF + 19;
    const show = showHarvestInWorld(scene, spec, { x: 0, z: 0, facing: 0 }, hooks() as never, { groundY: () => 0, reach: 60, scope: createWorldScope(scene) });
    const m = new THREE.Matrix4(), box = new THREE.Box3();
    show.ears.geometry.computeBoundingBox();
    const ears = Array.from({ length: 19 }, (_, i) => { show.ears.getMatrixAt(i, m); return box.copy(show.ears.geometry.boundingBox!).applyMatrix4(m).clone(); });
    for (let i = 0; i < 9; i++) expect(ears[i].min.z - ears[i + 10].max.z, 'the gap between the rows').toBeGreaterThan(0.15);
    show.close();
  });
});
