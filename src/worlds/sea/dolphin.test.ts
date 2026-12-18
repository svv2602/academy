import { describe, expect, it } from 'vitest';
import { COLLECT, DAILY_PLACES } from './collect';
import { BENDS, DOLPHIN, DOLPHIN_KEEP, HALF_AT, WAY_END, WAY_LEN, WAY_START, createChase, inDolphinWay, offWay, projectWay, wayAt, type Chase, type Event } from './dolphin';
import { dolphinGeometry } from './dolphin-look';
import { BIG_SHELLS, PIP_PLACE } from './en-places';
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
  it('is about 120 m of open water inside the edge of the sea, a loop from by the way in and back near it, with bends to leap at', () => {
    expect(WAY_LEN).toBeGreaterThan(110);
    expect(WAY_LEN).toBeLessThan(132);
    expect(d(WAY_START, SPAWN)).toBeLessThan(21);
    expect(d(WAY_END, SPAWN)).toBeLessThan(27);
    expect(BENDS.filter((s) => s < HALF_AT).length).toBeGreaterThanOrEqual(1);
    expect(BENDS.filter((s) => s > HALF_AT).length).toBeGreaterThanOrEqual(1);
    // no two stretches of the way far apart along it come near each other: where she is against it is never in doubt
    const close = along.flatMap((p, i) => along.slice(i + 25).filter((q) => d(p, q) < 13).map((q) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)} ~ ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`));
    expect(close).toEqual([]);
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
      ['Pip', [PIP_PLACE], 6],
      ['a big shell', [...BIG_SHELLS], 5],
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
function play(chase: Chase, opts: { speed: number | ((c: Chase) => number); delay?: number; from?: number; until: number; stand?: [number, number]; side?: number; each?: (c: Chase, her: P) => void }) {
  const events: [number, Event][] = [], phases: string[] = [];
  let s = opts.from ?? 0, t = 0;
  const delay = opts.delay ?? 1.6;      // she hears the word and sets off
  const dt = 1 / 30;
  while (t < opts.until && chase.phase !== 'over') {
    const standing = opts.stand && t >= opts.stand[0] && t < opts.stand[1];
    if (!standing && t >= delay) s = Math.min(WAY_LEN, s + (typeof opts.speed === 'function' ? opts.speed(chase) : opts.speed) * dt);
    const p = wayAt(s), her = { x: p.x + (opts.side ?? 0), z: p.z };
    for (const e of chase.step(dt, her, false)) events.push([t, e]);
    opts.each?.(chase, her);
    if (phases[phases.length - 1] !== chase.phase) phases.push(chase.phase);
    t += dt;
  }
  return { events, phases, s, t };
}
const names = (r: { events: [number, Event][] }) => r.events.map(([, e]) => e);

describe('the chase', () => {
  it('begins with the dolphin looking on; her own swim does not catch it on the way: it turns to tease her, about the middle at most', () => {
    const c = createChase();
    let most = 0;
    const r = play(c, { speed: 5.4, until: 40, each: (ch) => { if (!ch.swapped) most = Math.max(most, projectWay(ch.dolphin).s); } });
    expect(names(r)[0]).toBe('go');
    expect(r.events[0][0]).toBeGreaterThanOrEqual(DOLPHIN.readyS - 0.05);
    // she catches it only where it waits for her, teasing
    const tease = names(r).indexOf('tease'), touch = names(r).indexOf('touch');
    expect(tease).toBeGreaterThan(0);
    if (touch >= 0) expect(touch).toBeGreaterThan(tease);
    expect(most).toBeLessThanOrEqual(HALF_AT + DOLPHIN.weaveA + 0.01);
  });

  it('is caught by her boosted swim in the first half: the somersault, the roles swapped', () => {
    const c = createChase();
    const r = play(c, { speed: 8.6, until: 30 });
    expect(names(r).filter((e) => e !== 'leap' && e !== 'tease').slice(0, 3)).toEqual(['go', 'touch', 'turn']);
    expect(r.phases.filter((p) => p !== 'tease').slice(0, 4)).toEqual(['ready', 'lead', 'flip', 'rest']);
    expect(c.swapped).toBe(true);
  });

  it('teases her on the spot when she is left behind and swims on when she comes near', () => {
    const c = createChase();
    const at: number[] = [];
    // she stays at the start for 10 s, then swims boosted
    const r = play(c, { speed: 8.6, stand: [0, 10], until: 30, each: (ch) => { if (ch.phase === 'tease') at.push(projectWay(ch.dolphin).s); } });
    expect(r.phases.slice(0, 3)).toEqual(['ready', 'lead', 'tease']);
    expect(Math.max(...at) - Math.min(...at)).toBeLessThan(DOLPHIN.weaveA * 2 + 0.5);    // it stays where it turned
    expect(r.phases.indexOf('lead', 2)).toBeGreaterThan(2);                             // and swims on
    expect(names(r)).toContain('touch');
  });

  it('swims in waves and weaves off the line, and leaps up at the bends of the way', () => {
    const c = createChase();
    let top = 0, low = Infinity, off = 0;
    const r = play(c, { speed: 5.4, until: 14, each: (ch) => { if (ch.phase === 'lead') { top = Math.max(top, ch.lift); low = Math.min(low, ch.lift); off = Math.max(off, offWay(ch.dolphin)); } } });
    expect(low).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThan(DOLPHIN.waveA * 2 + 0.5);                 // a leap over its waves
    expect(top).toBeLessThanOrEqual(DOLPHIN.waveA * 2 + DOLPHIN.candleH + 0.01);
    expect(off).toBeGreaterThan(DOLPHIN.weaveA * 0.8);
    expect(off).toBeLessThanOrEqual(DOLPHIN.weaveA + 0.01);
    expect(names(r)).toContain('leap');
  });

  it('chases her close in the second half: her own swim is caught, a touch takes nothing - it tickles her and she swims off', () => {
    const c = createChase();
    const r = play(c, { speed: (ch) => (ch.swapped && ch.phase !== 'flip' ? 5.4 : 8.6), until: 50 });
    expect(names(r).filter((e) => e === 'touch').length).toBeGreaterThanOrEqual(2);
    expect(r.phases).toContain('chase');
    expect(r.phases).toContain('circle');
    expect(names(r)).not.toContain('quit');
  });

  it('does not catch a boosted swim, but keeps close behind it', () => {
    const c = createChase();
    let far = 0;
    const r = play(c, { speed: 8.6, until: 60, each: (ch, her) => { if (ch.phase === 'chase') far = Math.max(far, d(ch.dolphin, her)); } });
    expect(names(r).filter((e) => e === 'touch')).toHaveLength(1);       // only the catch-up's own
    expect(far).toBeLessThan(DOLPHIN.farM + 3);
    const c2 = createChase();
    const r2 = play(c2, { speed: (ch) => (ch.swapped ? 3.5 : 8.6), until: 50, stand: [14, 22] });
    // standing, the dolphin that came to her tickles her and rests: after the round no further touch while she stands
    expect(r2.events.filter(([t, e]) => e === 'touch' && t > 17 && t < 22).length).toBeLessThanOrEqual(1);
  });

  it('ends at the end of the way: the dolphin leaps in an arc over her, they are glad, and then it is over', () => {
    const c = createChase();
    let overHer = 0;
    const r = play(c, { speed: 8.6, until: 80, each: (ch) => { const o = ch.jumpOver; if (o && d(ch.dolphin, o) < 0.6) overHer = Math.max(overHer, ch.lift); } });
    expect(names(r).filter((e) => e === 'finish')).toHaveLength(1);
    expect(names(r).filter((e) => e === 'land')).toHaveLength(1);
    expect(r.phases.slice(-3)).toEqual(['jump', 'cheer', 'over']);
    expect(overHer).toBeGreaterThan(DOLPHIN.overH * 0.9);
    expect(names(r)).not.toContain('quit');
  });

  it('is left quietly when she swims far off the way or something takes the game; after the jump nothing ends it', () => {
    const c = createChase();
    expect(c.step(0.1, { x: WAY_START.x - 30, z: WAY_START.z - 30 }, false)).toEqual(['quit']);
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
