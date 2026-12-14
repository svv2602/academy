/**
 * The places of the requests of the spring and the autumn (./year-requests.ts) and of what they leave (./season-pack.ts):
 * the queen's pysanka is played before her, not on her, at every level, sideways and upright; the deer's sorted heaps
 * lie off the arc of her sort (her chain's task, played again in the days after), off the path and out of the pond;
 * made, each joins the pack of its season - one mesh still.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRng } from '../../core/rng';
import { createWorldScope } from '../../game/scope';
import { generate as sortTask, generateTwo } from '../../game/tasks/sort';
import { inTask } from '../../game/worldtasks/blockers';
import { generateHalf, showHalfInWorld } from '../../game/worldtasks/half-show';
import { showSortInWorld } from '../../game/worldtasks/sort';
import type { SpokenKey } from '../../ui/strings';
import { QUESTS } from './quests';
import { POND } from './layout';
import { pathDist } from './terrain';
import { FLOAT_SCALE, HEAPS_MADE, HEAP_R, HEAP_STEP, buildSeasonThings } from './season-pack';
import { eggMadeAt, eggPlace, heapsMadeAt, leavesPlace, wreathMadeAt, wreathPlace } from './year-requests';
import { generateWreath, showWreathInWorld, WREATH_WIDTH } from '../../game/worldtasks/wreath';
import { SHORE_R } from './pond';

const hooks = { prompt() {}, number() {}, good() {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() } as never;
const LINES = { prompt: 'queen_egg_ask' as SpokenKey, way: 'sweet_snow_hint_1' as SpokenKey, together: 'sweet_snow_hint_2' as SpokenKey };
const placeOf = (id: string) => { const q = QUESTS.find((x) => x.id === id)!; return { x: q.x, z: q.z, heading: q.heading }; };
/** m: how high the middle of a resident's body is; how far ahead her head reaches, and how high (./sort-place.test.ts). */
const MIDDLE_UP = 0.8, HEAD_AHEAD = 0.9, HEAD_UP = 1.6;

describe('the queen\'s pysanka before her', () => {
  it('neither her body nor her head on the place of the task, at every level, sideways and upright', () => {
    const q = placeOf('queen');
    for (const level of [1, 2, 3, 4, 5]) for (const upright of [false, true]) {
      const show = showHalfInWorld(new THREE.Scene(), generateHalf(level, createRng(`egg-${level}`), LINES), eggPlace(q), hooks,
        { groundY: () => 0, reach: 60, scope: createWorldScope(new THREE.Scene()), upright, look: 'egg' });
      for (const [ahead, up, what] of [[0, MIDDLE_UP, 'body'], [HEAD_AHEAD, HEAD_UP, 'head']] as const) {
        const p = new THREE.Vector3(q.x + Math.sin(q.heading) * ahead, up, q.z + Math.cos(q.heading) * ahead);
        expect(inTask(show, p), `level ${level}${upright ? ' upright' : ''}: her ${what}`).toBe(false);
      }
    }
  });
});

describe('the made pysanka', () => {
  it('stands off the path and off the place of the task', () => {
    const q = placeOf('queen'), e = eggMadeAt(q), t = eggPlace(q);
    expect(pathDist(e.x, e.z)).toBeGreaterThan(1.6 + 0.4);
    expect(Math.hypot(e.x - t.x, e.z - t.z)).toBeGreaterThan(2);
  });
});

describe('the unicorn\'s wreath before her, and on the pond once made', () => {
  const u = placeOf('unicorn');
  const W = { prompt: 'unicorn_wreath_ask' as SpokenKey, way: 'fairy_wreath_hint_1' as SpokenKey, together: 'fairy_wreath_hint_2' as SpokenKey };

  it('neither her body nor her head on the place of the task, at every level, sideways and upright', () => {
    for (const level of [2, 3, 4, 5]) for (const upright of [false, true]) {
      const show = showWreathInWorld(new THREE.Scene(), generateWreath(level, createRng(`wreath-${level}`), W), wreathPlace(u), hooks,
        { groundY: () => 0, reach: 60, scope: createWorldScope(new THREE.Scene()), upright });
      for (const [ahead, up, what] of [[0, MIDDLE_UP, 'body'], [HEAD_AHEAD, HEAD_UP, 'head']] as const) {
        const p = new THREE.Vector3(u.x + Math.sin(u.heading) * ahead, up, u.z + Math.cos(u.heading) * ahead);
        expect(inTask(show, p), `level ${level}${upright ? ' upright' : ''}: her ${what}`).toBe(false);
      }
    }
  });

  it('the made wreath floats whole on the water, on her side of the pond', () => {
    const w = wreathMadeAt(u), r = Math.hypot(w.x - POND.x, w.z - POND.z);
    // the bow sticks out on one side: the whole width is the reach from its middle
    expect(r + WREATH_WIDTH * FLOAT_SCALE, 'clear of the shore').toBeLessThan(SHORE_R);
    expect(Math.hypot(w.x - u.x, w.z - u.z), 'nearer her than the far shore').toBeLessThan(Math.hypot(POND.x - u.x, POND.z - u.z));
    // not behind her from the path: seen from her side of the pond the wreath is off the line from her to the middle
    const ux = POND.x - u.x, uz = POND.z - u.z, ud = Math.hypot(ux, uz), off = Math.abs((w.x - u.x) * uz - (w.z - u.z) * ux) / ud;
    expect(off, 'beside her, not behind her').toBeGreaterThan(WREATH_WIDTH * FLOAT_SCALE);
  });
});

describe('the deer\'s heaps of leaves', () => {
  const deer = placeOf('deer'), at = heapsMadeAt(deer);
  const heaps = HEAPS_MADE.map((_, k) => {
    const off = (k - 1.5) * HEAP_STEP;
    return new THREE.Vector3(at.x + Math.cos(at.facing) * off, 0.1, at.z - Math.sin(at.facing) * off);
  });

  it('lie off the arc of her sort at every level, in both looks', () => {
    for (const level of [1, 2, 3, 4, 5]) for (const look of [undefined, 'leaves'] as const) {
      const spec = (level >= 4 && look ? generateTwo : sortTask)(level, createRng(`heaps-${level}`));
      const show = showSortInWorld(new THREE.Scene(), spec, leavesPlace(deer), hooks, { groundY: () => 0, reach: 60, scope: createWorldScope(new THREE.Scene()), look });
      for (const [k, p] of heaps.entries()) expect(inTask(show, p), `level ${level} ${look ?? 'crystals'}: heap ${k}`).toBe(false);
    }
  });

  it('lie off the path and out of the pond, and not on the deer', () => {
    for (const [k, p] of heaps.entries()) {
      expect(pathDist(p.x, p.z), `heap ${k} by the path`).toBeGreaterThan(1.6 + HEAP_R);
      expect(Math.hypot(p.x - POND.x, p.z - POND.z), `heap ${k} by the pond`).toBeGreaterThan(POND.r + 1);
      expect(Math.hypot(p.x - deer.x, p.z - deer.z), `heap ${k} under the deer`).toBeGreaterThan(1.2);
    }
  });
});

describe('what was made, in the pack of its season', () => {
  const count = (m: THREE.Mesh | null) => m!.geometry.getAttribute('position').count;
  it('the pysanka joins the spring\'s pack, the heaps the autumn\'s; one mesh each, nothing of them in another season', () => {
    const made = { egg: eggMadeAt(placeOf('queen')), heaps: heapsMadeAt(placeOf('deer')) };
    for (const s of ['spring', 'autumn']) {
      const scene = new THREE.Scene(), plain = count(buildSeasonThings(new THREE.Scene(), s, () => 0));
      const pack = buildSeasonThings(scene, s, () => 0, made);
      expect(scene.children, s).toHaveLength(1);
      expect(count(pack), `${s}: what was made is in it`).toBeGreaterThan(plain);
    }
    expect(count(buildSeasonThings(new THREE.Scene(), 'summer', () => 0, made))).toBe(count(buildSeasonThings(new THREE.Scene(), 'summer', () => 0)));
  });

  it('the wreath joins the summer\'s pack on the water, in its flowers\' colours; one mesh', () => {
    const at = wreathMadeAt(placeOf('unicorn')), scene = new THREE.Scene();
    const plain = count(buildSeasonThings(new THREE.Scene(), 'summer', () => 0));
    const pack = buildSeasonThings(scene, 'summer', () => 0, { wreath: at })!;
    expect(scene.children).toHaveLength(1);
    const pos = pack.geometry.getAttribute('position'), col = pack.geometry.getAttribute('color');
    expect(pos.count).toBeGreaterThan(plain);
    // the vertices added are the wreath's: on the water by its place, and some of them a flower's red
    let near = 0, red = 0;
    for (let i = plain; i < pos.count; i++) {
      if (Math.hypot(pos.getX(i) - at.x, pos.getZ(i) - at.z) < WREATH_WIDTH * FLOAT_SCALE && Math.abs(pos.getY(i) - at.y) < 0.5) near++;
      if (col.getX(i) > 0.8 && col.getY(i) < 0.5) red++;
    }
    expect(near).toBe(pos.count - plain);
    expect(red).toBeGreaterThan(0);
  });
});
