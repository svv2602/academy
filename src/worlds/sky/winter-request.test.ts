// @vitest-environment happy-dom
/**
 * Chirika's request of the winter, «Годівничка» (./winter-request.ts): where the two feeders of the task stand, their look,
 * the request's skill and words, and the feeders by her mailbox in the pack once it is done (./winter-pack.ts).
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRIENDS } from './index';
import { ISLANDS, MILL, MILLS, RAIL } from './layout';
import { CHIRIKA_AT } from './postcard';
import { buildScenery } from './scenery';
import { colliders } from './terrain';
import { FEEDERS_SIDE, buildSkyWinterPack, skyFeeders } from './winter-pack';
import { FEEDER, FEEDER_LOOK, WINTER_KEY, createWinterRequest, feederPlace } from './winter-request';
import { STICKERS, YEAR_REQUESTS } from '../../game/year-map';
import { strings } from '../../seasons/strings-seasons';
import { season } from '../../game/season';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const chirika = FRIENDS.find((f) => f.id === 'chirika')!;

afterEach(() => { season.now = 'summer'; colliders.length = 0; });

describe('the feeders of the task before Chirika', () => {
  it('stand on her island inside its rail, the tokens before them too, away from the windmills', () => {
    const at = feederPlace(chirika.x, chirika.z, chirika.heading);
    const fx = Math.sin(at.facing), fz = Math.cos(at.facing), sx = -Math.cos(at.facing), sz = Math.sin(at.facing);
    // the show's footprint (src/game/worldtasks/compose.ts): the two feeders 1.5 m apart, up to four tokens 1.2 m apart 1.6 m before them
    const corners = [[-1.4, 0.6], [1.4, 0.6], [-2.4, -2.2], [2.4, -2.2]].map(([side, front]) => ({ x: at.x + sx * side - fx * front, z: at.z + sz * side - fz * front }));
    for (const c of [at, ...corners]) {
      expect(near(c, ISLANDS.mills), `(${c.x.toFixed(1)}, ${c.z.toFixed(1)})`).toBeLessThan(ISLANDS.mills.r - RAIL);
      for (const m of MILLS) expect(near(c, m)).toBeGreaterThan(MILL.towerR + 1);
    }
    // before her: the child looks at her over the feeders
    expect(near(at, CHIRIKA_AT)).toBeCloseTo(3.2, 5);
  });

  it('are a feeder of the tray and a seed, each geometry in its colours, its foot at the ground', () => {
    for (const g of [FEEDER_LOOK.container(), FEEDER_LOOK.item()]) {
      expect(g.getAttribute('color')).toBeTruthy();
      g.computeBoundingBox();
      expect(g.boundingBox!.min.y).toBeCloseTo(0, 2);
    }
    const tray = FEEDER_LOOK.container(); tray.computeBoundingBox();
    expect(tray.boundingBox!.max.y).toBeLessThan(FEEDER.h + 0.1);
    // the grains lie on the tray's floor, inside its rim
    expect(FEEDER_LOOK.top).toBeCloseTo(FEEDER.h - FEEDER.rim, 5);
    expect(FEEDER_LOOK.r * 1.5 / 2).toBeLessThan(FEEDER.w / 2);
    // a grain big enough to count on a phone held upright, smaller than the step between two in a row of four
    const seed = FEEDER_LOOK.item(); seed.computeBoundingBox();
    const long = seed.boundingBox!.max.x - seed.boundingBox!.min.x;
    expect(long).toBeGreaterThan(0.18);
    expect(long).toBeLessThan((FEEDER_LOOK.r * 1.5) / 3);
  });
});

describe('the request', () => {
  const g = { rng: () => 0.5, scene: new THREE.Scene(), hooksFor: () => ({}), groundY: () => 0, touch: false } as never;

  it('is the composition of a number, asked and thanked in Chirika\'s words, its sticker on the map of the year', () => {
    const ask = createWinterRequest(g, { own: () => {} } as never, async () => ({ solved: true, wrong: 0 }));
    expect(ask.key).toBe(WINTER_KEY);
    expect(ask.task.skill).toBe('compose');
    expect(ask.top).toBe(5);
    for (const k of [ask.ask as string, ask.thanks]) {
      expect(strings.table.uk[k as keyof typeof strings.table.uk], k).toBeTruthy();
      expect((strings.cast as Record<string, { world: string; who: string }>)[k]).toEqual({ world: 'sky', who: 'chirika' });
    }
    expect(strings.table.uk.sky_winter).toBeTruthy();
    expect(YEAR_REQUESTS).toContain(WINTER_KEY);
    expect(STICKERS[WINTER_KEY]).toBeTruthy();
  });

  it('is asked in the winter only', () => {
    const ask = createWinterRequest(g, { own: () => {} } as never, async () => ({ solved: true, wrong: 0 }));
    season.now = 'summer';
    expect(ask.on()).toBe(false);
  });
});

describe('the feeders by her mailbox once it is done', () => {
  it('stand beside it, on her island, out of the scenery and away from the task', () => {
    buildScenery(new THREE.Scene());
    const at = feederPlace(chirika.x, chirika.z, chirika.heading);
    for (const f of skyFeeders(chirika.x, chirika.z, chirika.heading)) {
      expect(near(f, chirika)).toBeGreaterThan(FEEDERS_SIDE - 0.01);
      expect(near(f, ISLANDS.mills)).toBeLessThan(ISLANDS.mills.r - RAIL);
      expect(near(f, at)).toBeGreaterThan(2.5);
      for (const c of colliders) if (near(c, chirika) > 0.5) expect(near(f, c), `in a collider at (${c.x}, ${c.z})`).toBeGreaterThan(c.r);
    }
  });

  it('come into the pack of the winter, in the same one mesh', () => {
    const plain = buildSkyWinterPack(new THREE.Scene(), { groundY: () => 0 });
    const made = buildSkyWinterPack(new THREE.Scene(), { groundY: () => 0, feeders: { x: chirika.x, z: chirika.z, heading: chirika.heading } });
    expect(made.name).toBe('winter-pack');
    expect(made.geometry.getAttribute('position').count).toBeGreaterThan(plain.geometry.getAttribute('position').count);
    expect(made.geometry.getAttribute('position').count / 3).toBeLessThan(6000);
  });
});
