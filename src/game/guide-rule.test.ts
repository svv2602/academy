// @vitest-environment happy-dom
/**
 * The cat's sparkles «show and fade» (the customer's «ок» of 2026-12-07 ≈20:38 and 20:39, src/game/guide-rule.ts,
 * src/game/guide.ts): the same in every world and the hub - a new goal: the beam and the trail for 5 s, fading out, not
 * cut; then nothing while she makes progress; 90 s with none - a short flash towards the goal once in 90 s; a tap on
 * the cat - the whole trail for its time; the parent's choice over all.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GUIDE } from '../core/tuning';
import { goalIsNew, guideShows, guideState, progressOf } from './guide-rule';

vi.mock('./fx', () => ({ glowTex: null }));
vi.mock('../core/materials', () => ({ uTime: { value: 0 } }));

const LONG = Infinity;

describe('the rule', () => {
  it('the numbers the customer said «ок» to: 5 s of a new goal, 90 s with no progress, a flash once in 90 s', () => {
    expect([GUIDE.goalS, GUIDE.idleS, GUIDE.flashEveryS]).toEqual([5, 90, 90]);
    expect(GUIDE.fadeS).toBeLessThan(GUIDE.goalS);
    expect(GUIDE.flashS).toBeLessThan(GUIDE.flashEveryS);
  });
  it('a new goal: the trail whole at first, fading in its last seconds - never cut - and gone at 5 s', () => {
    expect(guideShows(0, 0, null)).toEqual({ show: 'trail', a: 1 });
    expect(guideShows(GUIDE.goalS - GUIDE.fadeS - 0.01, 0, null).a).toBe(1);
    const steps = Array.from({ length: 31 }, (_, i) => guideShows(GUIDE.goalS - GUIDE.fadeS + (i * GUIDE.fadeS) / 30, 0, null).a);
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]).toBeLessThanOrEqual(steps[i - 1]);
      expect(steps[i - 1] - steps[i]).toBeLessThan(0.1);      // smooth: no step bigger than a tenth
    }
    expect(guideShows(GUIDE.goalS - 0.01, 0, null).show).toBe('trail');
    expect(guideShows(GUIDE.goalS, 0, null)).toEqual({ show: null, a: 0 });
  });
  it('then nothing while there is progress, under 90 s with none', () => {
    for (const q of [0, 10, 60, GUIDE.idleS - 0.01]) expect(guideShows(LONG, q, null).show, `${q}`).toBeNull();
  });
  it('90 s with no progress: a short flash towards the goal, once in 90 s, fading out', () => {
    expect(guideShows(LONG, GUIDE.idleS, null)).toEqual({ show: 'flash', a: 1 });
    expect(guideShows(LONG, GUIDE.idleS + GUIDE.flashS - 0.05, null).a).toBeLessThan(0.5);
    expect(guideShows(LONG, GUIDE.idleS + GUIDE.flashS + 0.01, null).show).toBeNull();
    expect(guideShows(LONG, GUIDE.idleS + 10, null).show).toBeNull();          // not every 10 s (the customer's 20:39)
    expect(guideShows(LONG, GUIDE.idleS + GUIDE.flashEveryS - 0.01, null).show).toBeNull();
    expect(guideShows(LONG, GUIDE.idleS + GUIDE.flashEveryS, null).show).toBe('flash');
    expect(guideShows(LONG, GUIDE.idleS + 3 * GUIDE.flashEveryS + 0.5, null).show).toBe('flash');
  });
  it('a tap on the cat: the whole trail for its time, fading at its end; then the rule again', () => {
    expect(guideShows(LONG, 0, 0)).toEqual({ show: 'trail', a: 1 });
    expect(guideShows(LONG, 0, GUIDE.askedS - GUIDE.fadeS - 0.01).a).toBe(1);
    expect(guideShows(LONG, 0, GUIDE.askedS - 0.05).show).toBe('trail');
    expect(guideShows(LONG, 0, GUIDE.askedS).show).toBeNull();
  });
  it('the parent\'s choice: "always" - the trail whole everywhere; "asked" - only after a tap on the cat, a new goal not shown', () => {
    expect(guideShows(LONG, 0, null, 'always')).toEqual({ show: 'trail', a: 1 });
    expect(guideShows(0, 999, null, 'asked').show).toBeNull();
    expect(guideShows(LONG, 0, 1, 'asked').show).toBe('trail');
  });
  it('a goal is new when it is more than a step from the goal of the frame before; the first is new', () => {
    expect(goalIsNew(null, { x: 0, z: 0 })).toBe(true);
    expect(goalIsNew({ x: 0, z: 0 }, { x: GUIDE.newGoalM - 0.1, z: 0 })).toBe(false);
    expect(goalIsNew({ x: 0, z: 0 }, { x: GUIDE.newGoalM + 0.1, z: 0 })).toBe(true);
  });
  it('progress: a task, a step of a chain, a find, a flag', () => {
    const save = { skills: { add: { level: 1, streak: 0, tasks: 2, first: 0, errors: 0 } } };
    const ws = { quests: { a: 1 }, flags: { x: true, y: false }, found: [3] };
    const n = progressOf(save, ws);
    expect(n).toBe(2 + 1 + 1 + 1);
    save.skills.add.tasks++; expect(progressOf(save, ws)).toBe(n + 1);
    ws.quests.a++; ws.found.push(4); ws.flags.y = true;
    expect(progressOf(save, ws)).toBe(n + 4);
  });
});

describe('the guide in a world', () => {
  const make = (world: string) => {
    const scene = new THREE.Scene(), hero = { root: new THREE.Object3D() };
    const g = { scene, hero, groundY: () => 0, world: { id: world }, save: { skills: {} } as { skills: object; hints?: string }, ws: { quests: {}, flags: {} as Record<string, boolean>, found: [] as number[] } };
    return { g, scene };
  };

  /** A guide in `world` and frames of 0.1 s with a goal (10 m off unless named). */
  const play = async (world: string) => {
    const { createGuide } = await import('./guide');
    const { g, scene } = make(world);
    const guide = createGuide(g as never);
    const trail = scene.children.find((c) => (c as THREE.Points).isPoints) as THREE.Points, beacon = scene.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh;
    let t = 0;
    const run = (s: number, target: THREE.Vector3 | null = new THREE.Vector3(10, 0, 0)) => { for (const end = t + s; t < end - 1e-9; t += 0.1) guide.update(t, target ? target.clone() : null); };
    const opacity = () => (trail.material as THREE.PointsMaterial).opacity;
    const beamA = () => ((beacon.material as THREE.ShaderMaterial).uniforms.uA as { value: number }).value;
    return { g, run, trail, beacon, opacity, beamA };
  };

  for (const w of ['fairy', 'forest', 'sea', 'sweet', 'sky', 'hub']) {
    it(`${w}: the first goal shown with its beam, fading, gone after 5 s; nothing then while she makes progress`, async () => {
      const { g, run, trail, beacon, opacity, beamA } = await play(w);
      run(0.2);
      expect([trail.visible, beacon.visible, opacity(), beamA()]).toEqual([true, true, 1, 1]);
      run(GUIDE.goalS - GUIDE.fadeS / 2 - 0.2);
      expect(opacity()).toBeGreaterThan(0);
      expect(opacity()).toBeLessThan(1);
      expect(beamA()).toBeCloseTo(opacity());
      run(GUIDE.fadeS);
      expect([trail.visible, beacon.visible, guideState.show]).toEqual([false, false, null]);
      for (let i = 0; i < 4; i++) { run(60); g.ws.found.push(i); }   // progress every 60 s: never 90 s with none
      run(0.2);
      expect(trail.visible).toBe(false);
    });
  }

  it('a new goal shows again; the same goal after a scene (no goal for a while) does not; a goal moving on does not', async () => {
    const { run, trail } = await play('fairy');
    run(GUIDE.goalS + 0.5);
    expect(trail.visible).toBe(false);
    run(20, null);
    run(0.2);
    expect(trail.visible).toBe(false);                                    // the same goal back after a scene
    for (let x = 10; x < 20; x += 0.5) run(0.1, new THREE.Vector3(x, 0, 0)); // a goal walking away, a little a frame
    expect(trail.visible).toBe(false);
    run(0.2, new THREE.Vector3(-10, 0, 5));                               // a new goal
    expect([trail.visible, guideState.show]).toEqual([true, 'trail']);
  });

  it('a new world: its first goal shown, even at the same place', async () => {
    const { g, run, trail } = await play('fairy');
    run(GUIDE.goalS + 0.5);
    expect(trail.visible).toBe(false);
    g.world.id = 'hub';
    run(0.2);
    expect(trail.visible).toBe(true);
  });

  it('90 s with no progress: a flash, no beam; once in 90 s; progress starts the count again', async () => {
    const { g, run, trail, beacon } = await play('sky');
    run(GUIDE.idleS - 0.5);
    expect(trail.visible).toBe(false);
    run(0.8);                                                             // (the first frame counts no time)
    expect([trail.visible, beacon.visible, guideState.show]).toEqual([true, false, 'flash']);
    run(GUIDE.flashS + 0.2);
    expect(trail.visible).toBe(false);
    run(GUIDE.flashEveryS - GUIDE.flashS - 1);
    expect(trail.visible).toBe(false);
    run(1);
    expect(guideState.show).toBe('flash');
    g.ws.found.push(1);
    run(0.2);
    expect(trail.visible).toBe(false);
    run(GUIDE.idleS - 1);
    expect(trail.visible).toBe(false);
  });

  it('time with no goal (a scene, a task) is not counted', async () => {
    const { run, trail } = await play('sea');
    run(60); run(120, null); run(20);
    expect(trail.visible).toBe(false);
  });

  it('a tap on the cat: the whole trail at once, for its time', async () => {
    const { run, trail, beacon } = await play('sky');
    run(GUIDE.goalS + 1);
    guideState.ask();
    run(0.2);
    expect([trail.visible, beacon.visible, guideState.asked]).toEqual([true, true, true]);
    run(GUIDE.askedS);
    expect(trail.visible).toBe(false);
  });

  it('the parent\'s choice is read from the save: "only when asked" hides a new goal, "always" shows the trail whole', async () => {
    const fairy = await play('fairy');
    fairy.g.save.hints = 'asked';
    fairy.run(0.2);
    expect([fairy.trail.visible, guideState.choice]).toEqual([false, 'asked']);
    const sky = await play('sky');
    sky.g.save.hints = 'always';
    sky.run(GUIDE.goalS + 10);
    expect([sky.trail.visible, sky.beacon.visible, sky.opacity()]).toEqual([true, true, 1]);
  });
});

describe('the wiring', () => {
  const src = (p: string) => (import.meta.glob(['./player.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[p];
  it('a tap on the cat asks for the way', () => {
    expect(src('./player.ts')).toContain("else if (to === 'cat') { catTap(g); guideState.ask(); }");
  });
});
