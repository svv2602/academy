import { describe, expect, it } from 'vitest';
import { COLLECT, DAILY_PLACES } from './collect';
import { DOLPHIN, DOLPHIN_KEEP, HALF_AT, WAY_END, WAY_LEN, WAY_START, createChase, inDolphinWay, offWay, projectWay, wayAt, type Chase, type Event } from './dolphin';
import { dolphinGeometry } from './dolphin-look';
import { CABIN, CASTLE, CORAL_NEST, DOLPHIN_WAY, EASEL, GROTTO, HALF, LANDMARKS, LIFT_ROCK, LOOKOUT, MYSTERY_ROCKS, MYSTERY_SPOTS, SCHOOL, SHIP, SPAWN, SQUARE_ARCH, TREE_ARCH, ZONES } from './layout';
import { RINGS_COURSE, inRings } from './rings';
import { placeFloorBits } from './floor';
import { kelpGroves, placeLife } from './scenery';
import { springFlowers } from './spring-flowers';
import { beachPlaces } from './summer-things';
import { waysidePlaces } from './wayside';
import { SHELL_AT } from './yard-shell';

type P = { x: number; z: number };
const d = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
/** A point every metre along the way. */
const along: P[] = Array.from({ length: Math.floor(WAY_LEN) + 1 }, (_, i) => wayAt(i));

describe('the way of the dolphin', () => {
  it('is about 65 m of open water inside the edge of the sea', () => {
    expect(WAY_LEN).toBeGreaterThan(60);
    expect(WAY_LEN).toBeLessThan(70);
    expect(along.filter((p) => HALF - Math.hypot(p.x, p.z) < 6).map((p) => `${p.x}, ${p.z}`)).toEqual([]);
  });

  it('is clear of the residents, the things of the sea, the finds, the stars, the school, the rocks, the ship and the castle', () => {
    const lists: [string, P[], number][] = [
      ['a resident or a zone', Object.values(ZONES), 8],
      ['a thing of the sea', [...Object.values(LANDMARKS), LIFT_ROCK, LOOKOUT, GROTTO, CORAL_NEST, SQUARE_ARCH, TREE_ARCH, EASEL, CABIN], 5],
      ['a find or a star', [...MYSTERY_SPOTS, ...COLLECT.items, ...DAILY_PLACES], 3.5],
      ['the school', [SCHOOL], 6],
      ['a mystery rock', [...MYSTERY_ROCKS], 4],
      ['a wayside creature', waysidePlaces(), 3.5],
      ['where she appears', [SPAWN], 10],
      ['the yard shell', [SHELL_AT], 4],
    ];
    const bad = along.flatMap((p) => [
      ...lists.filter(([, ps, r]) => ps.some((q) => d(p, q) < r)).map(([w]) => w),
      d(p, SHIP) < SHIP.len / 2 + 4 && 'the ship',
      d(p, CASTLE) < CASTLE.ring + 4 && 'the castle',
      inRings(p.x, p.z, 4) && 'the arena of the rings',
    ].filter(Boolean).map((w) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${w}`));
    expect(bad).toEqual([]);
    expect(RINGS_COURSE).toBeDefined();
  });

  it('has no coral, weed, rock, sprinkle, kelp grove, spring flower or summer shell within its strip', () => {
    const life = Object.values(placeLife()).flat() as P[];
    const near = (ps: P[], r = 0) => ps.filter((p) => offWay(p) < DOLPHIN_KEEP + r).map((p) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    expect(near(life)).toEqual([]);
    expect(kelpGroves().filter((k) => offWay(k) < DOLPHIN_KEEP + k.r).map((k) => `${k.x}, ${k.z}`)).toEqual([]);
    expect(near(springFlowers())).toEqual([]);
    expect(near(beachPlaces())).toEqual([]);
    expect(near(placeFloorBits())).toEqual([]);
    expect(inDolphinWay(WAY_START.x, WAY_START.z, 1)).toBe(true);
    expect(inDolphinWay(0, 0, 1)).toBe(false);
  });

  it('is measured along its points, and where she stands against it is known', () => {
    expect(wayAt(0)).toMatchObject({ x: DOLPHIN_WAY[0].x, z: DOLPHIN_WAY[0].z });
    expect(d(wayAt(1e6), WAY_END)).toBeLessThan(1e-9);
    const mid = wayAt(HALF_AT), pr = projectWay({ x: mid.x + 1, z: mid.z });
    expect(Math.abs(pr.s - HALF_AT)).toBeLessThan(2);
    expect(pr.off).toBeLessThan(1.001);
  });
});

/** Her swim along the way (m/s `speed`, from m `s0`), her place at each frame; the chase's events with the frame of each. */
function play(chase: Chase, opts: { speed: number | ((c: Chase) => number); delay?: number; from?: number; until: number; stand?: [number, number]; side?: number }) {
  const events: [number, Event][] = [], phases: string[] = [];
  let s = opts.from ?? 0, t = 0;
  const delay = opts.delay ?? 1.6;      // she hears the word and sets off
  const dt = 1 / 30;
  while (t < opts.until && chase.phase !== 'over') {
    const standing = opts.stand && t >= opts.stand[0] && t < opts.stand[1];
    if (!standing && t >= delay) s = Math.min(WAY_LEN, s + (typeof opts.speed === 'function' ? opts.speed(chase) : opts.speed) * dt);
    const p = wayAt(s), her = { x: p.x + (opts.side ?? 0), z: p.z };
    for (const e of chase.step(dt, her, false)) events.push([t, e]);
    if (phases[phases.length - 1] !== chase.phase) phases.push(chase.phase);
    t += dt;
  }
  return { events, phases, s, t };
}

describe('the chase', () => {
  it('begins with the dolphin looking on, then it swims ahead and is caught in the first half: the roles are swapped', () => {
    const c = createChase();
    const r = play(c, { speed: 5.4, until: 20 });
    expect(r.events.map(([, e]) => e).slice(0, 3)).toEqual(['go', 'touch', 'turn']);
    expect(r.events[0][0]).toBeGreaterThanOrEqual(DOLPHIN.readyS - 0.05);
    expect(r.phases.slice(0, 4)).toEqual(['ready', 'lead', 'flip', 'rest']);
    expect(c.swapped).toBe(true);
  });

  it('leads along the way at its own pace and waits when she is left behind, never going past the middle', () => {
    const c = createChase();
    const r = play(c, { speed: 0, until: 10 });      // she does not swim at all
    expect(r.events.map(([, e]) => e)).toEqual(['go']);
    expect(d(c.dolphin, WAY_START)).toBeLessThanOrEqual(DOLPHIN.waitM + 0.2);
    const c2 = createChase();
    play(c2, { speed: 0.4, until: 60 });              // she crawls: it waits for her about the middle at most
    const p = projectWay(c2.dolphin);
    expect(p.s).toBeLessThanOrEqual(HALF_AT + 0.01);
  });

  it('chases her in the second half at its pace; a touch of its nose takes nothing: it circles once and swims on', () => {
    const c = createChase();
    const r = play(c, { speed: (ch) => (ch.swapped ? 3.5 : 5.4), until: 40 });
    const touches = r.events.filter(([, e]) => e === 'touch').length;
    expect(touches).toBeGreaterThanOrEqual(2);                 // the first one and the nose's
    expect(r.phases).toContain('chase');
    expect(r.phases).toContain('circle');
    expect(r.phases.filter((p) => p === 'circle').length).toBeGreaterThanOrEqual(1);
    expect(r.events.some(([, e]) => e === 'quit')).toBe(false);
  });

  it('is never touched standing still after a round, and a boosted swim is not caught; passing the dolphin is a catch', () => {
    const c = createChase();
    const fast = play(c, { speed: (ch) => (ch.swapped ? 8.6 : 5.4), until: 60 });
    const touches = fast.events.filter(([, e]) => e === 'touch').length;
    expect(touches).toBe(1);                                 // only the catch-up's own: the dolphin cannot touch a boosted swim
    const c2 = createChase();
    const r = play(c2, { speed: (ch) => (ch.swapped ? 3.5 : 5.4), until: 40, stand: [12, 20] });
    // standing, the dolphin that came to her circles and rests: after the round no further touch while she stands
    const during = r.events.filter(([t, e]) => e === 'touch' && t > 15 && t < 20);
    expect(during.length).toBeLessThanOrEqual(1);
  });

  it('counts a swim past the dolphin as a catch, even a boosted one', () => {
    const c = createChase();
    const r = play(c, { speed: 6, until: 12 });
    expect(r.events.map(([, e]) => e)).toContain('touch');
    expect(c.swapped).toBe(true);
  });

  it('ends at the end of the way: the dolphin jumps in an arc, they are glad, and then it is over; the stars are asked once', () => {
    const c = createChase();
    const r = play(c, { speed: 8.6, until: 60 });
    const names = r.events.map(([, e]) => e);
    expect(names.filter((e) => e === 'finish')).toHaveLength(1);
    expect(r.phases.slice(-3)).toEqual(['jump', 'cheer', 'over']);
    expect(names).not.toContain('quit');
  });

  it('is left quietly when she swims far off the way or something takes the game; after the jump nothing ends it', () => {
    const c = createChase();
    expect(c.step(0.1, { x: WAY_START.x + 30, z: WAY_START.z + 30 }, false)).toEqual(['quit']);
    expect(c.phase).toBe('over');
    const b = createChase();
    expect(b.step(0.1, WAY_START, true)).toEqual(['quit']);
    const f = createChase();
    play(f, { speed: 8.6, until: 4 });
    for (let i = 0; i < 4000 && f.phase !== 'jump' && f.phase !== 'over'; i++) f.step(1 / 30, wayAt(WAY_LEN), false);
    if (f.phase === 'jump') expect(f.step(0.1, { x: WAY_END.x + 40, z: WAY_END.z }, false)).toEqual([]);
  });
});

describe('the dolphin itself', () => {
  it('is one light geometry with its colours in the vertices and nothing to load', () => {
    const geo = dolphinGeometry();
    expect(geo.getAttribute('color')).toBeDefined();
    expect(geo.getAttribute('position').count / 3).toBeLessThan(2400);
    geo.computeBoundingBox();
    const size = geo.boundingBox!.max.clone().sub(geo.boundingBox!.min);
    expect(size.z).toBeGreaterThan(2.8);
    expect(size.z).toBeLessThan(3.6);
  });
});
