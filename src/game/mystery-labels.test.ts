// @vitest-environment happy-dom
/**
 * The numbers over the mysterious stars (A5a, src/game/star-label.ts) are sprites of the scene: they go with the stars. A hold
 * on the stars (the walkthrough's `held`) leaves none of them in the scene, so a world built again with the hold on and the
 * first time with it off have the same scene (tools/worlds.mjs compares them: five sprites more at the first entry).
 */
import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld } from '../core/save';
import { mulberry32 } from '../core/util';
import { createPlanner } from './planner';
import { createMystery, mysteryHold, type MysteryHost } from './mystery-stars';

vi.mock('./star-label', () => ({ starLabel: () => new THREE.Sprite() }));
vi.mock('./stage', () => ({ playScene: (_s: unknown, _n: string, f: () => Promise<void>) => f() }));

beforeEach(() => { mysteryHold.held = false; mysteryHold.day = '2030-03-05'; });

function build() {
  const save = defaultSave(), ws = defaultWorld();
  const spots = Array.from({ length: 24 }, (_, i) => ({ x: (i % 6) * 10, z: Math.floor(i / 6) * 10 }));
  const g = {
    scene: new THREE.Scene(), save, ws, world: { id: 'fairy', mystery: { spots } }, ground: { resolve: () => {} }, groundY: () => 0,
    hero: { root: new THREE.Object3D() }, cam: {}, speech: { line: () => Promise.resolve(), later: () => {} }, sparks: { burst: () => {} },
    task: (run: () => Promise<unknown>) => run(), hooksFor: () => ({}), plan: createPlanner(save), rng: mulberry32(3),
    addStars: () => {}, above: () => new THREE.Vector3(), praise: () => Promise.resolve(), persist: () => {},
  } as unknown as MysteryHost;
  const m = createMystery(g, null, () => ({}) as never);
  const sprites = () => g.scene.children.filter((o) => (o as THREE.Sprite).isSprite).length;
  return { m, sprites, g };
}

describe('the numbers over the mysterious stars', () => {
  it('stand in the scene with the five stars of the day and are gone when the stars are held back', () => {
    const { m, sprites } = build();
    expect(sprites()).toBe(5);
    mysteryHold.held = true; m.update(0, false);
    expect(sprites()).toBe(0);
    mysteryHold.held = false; m.update(0, false);
    expect(sprites()).toBe(5);
  });
  it('are taken out of the scene with the world', () => {
    const { m, sprites } = build();
    m.dispose();
    expect(sprites()).toBe(0);
  });
});
