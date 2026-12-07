// @vitest-environment happy-dom
// Iskorka's lead to the grotto (PLAY-58): her way and the course of a lead (./grotto-lead.ts), its thresholds in game
// time, and the world's wiring that calls her home before any talk (./index.ts, ./grotto-lead-play.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  AWAY_R, BACK_SPEED, BEFORE_SHELL, CATCH_R, FOUND_S, GLOW_S, INSIDE_MAX_S, LAG_R, LEAD_HOME, LEAD_SPEED, OFFER_IN, OFFER_R, SNAP_R, TALK_R, WAIT_MAX_S,
  along, createLead, leadWay, reefTurn, wayLength, type LeadHost,
} from './grotto-lead';
import { FRIENDS } from './index';
import { GROTTO, PATHS, ZONES } from './layout';
import { FIND_R, GROTTO_R, grottoOf, grottoRocks } from './secrets';

// the sea's module draws a glow on a canvas when it loads; happy-dom has none (as ./pet.test.ts)
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** The least distance from `c` to the segment a-b. */
const toSegment = (a: { x: number; z: number }, b: { x: number; z: number }, c: { x: number; z: number }) => {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const k = l2 ? Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / l2)) : 0;
  return Math.hypot(a.x + dx * k - c.x, a.z + dz * k - c.z);
};

/** A course with a host that records what it is asked. */
function course() {
  const moves: { at: { x: number; z: number }; face: number | null }[] = [], glows: { x: number; z: number }[] = [], pops: { x: number; z: number }[] = [];
  const host: LeadHost = { move: (at, face) => moves.push({ at: { ...at }, face }), glow: (at) => glows.push({ ...at }), pop: (from) => pops.push({ ...from }) };
  return { lead: createLead(host), moves, glows, pops };
}
/** Steps the course `s` seconds of game time in frames of `dt`, the heroine where `hero()` says. */
function run(lead: ReturnType<typeof createLead>, s: number, hero: () => { x: number; z: number }, o = { found: false, busy: false }, dt = 0.05) {
  for (let t = 0; t < s; t += dt) lead.update(dt, hero(), o);
}

describe('Iskorka\'s way to the grotto (./grotto-lead.ts)', () => {
  it('starts at her home (./index.ts FRIENDS iskorka) and turns off the way between the reef and the trench', () => {
    const def = FRIENDS.find((c) => c.id === 'iskorka')!;
    expect(LEAD_HOME).toEqual({ x: def.x, z: def.z });
    const way = leadWay();
    expect(way[0]).toEqual(LEAD_HOME);
    expect(reefTurn()).toEqual(PATHS.find((p) => p.includes(ZONES.reef) && p.includes(ZONES.trench))![1]);
    expect(way[1]).toEqual(reefTurn());
  });

  it('goes in through the curtain\'s middle and ends inside the ring of rocks, before the shell - out of the heroine\'s reach of finding it', () => {
    const way = leadWay(), { opening, pearl } = grottoOf(), end = way[way.length - 1];
    expect(way[3]).toEqual(opening);
    expect(near(end, GROTTO)).toBeLessThan(GROTTO_R - 1);
    expect(near(end, pearl)).toBeCloseTo(BEFORE_SHELL, 5);
    expect(BEFORE_SHELL).toBeGreaterThan(FIND_R);
  });

  it('passes no rock of the grotto: every leg clear of every rock (the way in is the opening)', () => {
    const way = leadWay();
    for (let i = 1; i < way.length; i++) {
      for (const k of grottoRocks()) expect(toSegment(way[i - 1], way[i], k), `leg ${i}, the rock at ${k.x.toFixed(1)}, ${k.z.toFixed(1)}`).toBeGreaterThan(k.r * 0.9);
    }
  });

  it('`along` walks it by metres, its end held at the last point', () => {
    const way = leadWay(), len = wayLength(way);
    expect(along(way, 0)).toMatchObject(way[0]);
    expect(near(along(way, len), way[way.length - 1])).toBeLessThan(1e-9);
    expect(near(along(way, len + 5), way[way.length - 1])).toBeLessThan(1e-9);
    const first = near(way[0], way[1]);
    expect(near(along(way, first / 2), { x: (way[0].x + way[1].x) / 2, z: (way[0].z + way[1].z) / 2 })).toBeLessThan(1e-9);
  });

  it('the ring of the offer is out of the reach of her talk; she is slower than the heroine; the thresholds hold together', () => {
    expect(OFFER_IN).toBeGreaterThan(TALK_R);
    expect(OFFER_R).toBeGreaterThan(OFFER_IN);
    expect(LEAD_SPEED).toBeLessThan(5.4);
    expect(CATCH_R).toBeLessThan(LAG_R);
    expect(SNAP_R).toBeLessThan(AWAY_R);
  });
});

describe('the course of a lead (./grotto-lead.ts createLead), in game time', () => {
  const way = leadWay(), len = wayLength(way);
  /** The heroine CATCH_R - 1 m behind her on the way: she follows. */
  const behind = (lead: ReturnType<typeof createLead>) => () => { const p = lead.at(); const d = near(p, LEAD_HOME) || 1; const k = Math.max(0, d - (CATCH_R - 1)) / d; return { x: LEAD_HOME.x + (p.x - LEAD_HOME.x) * k, z: LEAD_HOME.z + (p.z - LEAD_HOME.z) * k }; };

  it('is home until started; started, she swims her way at LEAD_SPEED, followed, and is inside in its length over her pace', () => {
    const { lead } = course();
    run(lead, 2, () => LEAD_HOME);
    expect(lead.phase()).toBe('home');
    lead.start();
    expect(lead.phase()).toBe('lead');
    const follow = behind(lead);
    run(lead, len / LEAD_SPEED - 0.5, follow);
    expect(lead.phase()).toBe('lead');
    run(lead, 1, follow);
    expect(lead.phase()).toBe('inside');
    expect(near(lead.at(), way[way.length - 1])).toBeLessThan(1e-6);
  });

  it('waits once the heroine is farther than LAG_R, facing her; goes on once she is nearer than CATCH_R', () => {
    const { lead, moves } = course();
    lead.start();
    const stay = { x: LEAD_HOME.x, z: LEAD_HOME.z };
    run(lead, LAG_R / LEAD_SPEED + 0.5, () => stay);
    expect(lead.phase()).toBe('wait');
    expect(near(lead.at(), stay)).toBeGreaterThan(LAG_R);
    const at = lead.at(), last = moves[moves.length - 1];
    expect(last.face).toBeCloseTo(Math.atan2(stay.x - at.x, stay.z - at.z), 5);
    run(lead, 2, () => stay);
    expect(lead.at()).toEqual(at);                   // she stays where she waits
    run(lead, 0.2, () => ({ x: at.x + 1, z: at.z }));
    expect(lead.phase()).toBe('lead');
    expect(lead.last().waits).toBe(1);
  });

  it('never stays at the curtain: left behind, she is home within WAIT_MAX_S and her way back', () => {
    const { lead } = course();
    lead.start();
    run(lead, LAG_R / LEAD_SPEED + WAIT_MAX_S + len / BACK_SPEED + 2, () => LEAD_HOME);
    expect(lead.phase()).toBe('home');
    expect(lead.last().end).toBe('waited');
    expect(lead.at()).toEqual({ x: LEAD_HOME.x, z: LEAD_HOME.z });
  });

  it('inside, her lantern flashes every GLOW_S; nobody comes to the shell - home within INSIDE_MAX_S and her way back', () => {
    const { lead, glows } = course();
    lead.start();
    const follow = behind(lead);
    run(lead, len / LEAD_SPEED + 0.5, follow);
    expect(lead.phase()).toBe('inside');
    const hold = follow();
    run(lead, GLOW_S * 3 + 0.01, () => hold);
    expect(glows.length).toBeGreaterThanOrEqual(3);
    expect(glows.every((p) => near(p, way[way.length - 1]) < 1e-6)).toBe(true);
    run(lead, INSIDE_MAX_S + len / BACK_SPEED + 2, () => hold);
    expect(lead.phase()).toBe('home');
    expect(lead.last().end).toBe('waited');
  });

  it('the heroine farther than AWAY_R: over, and she is home at once (out of sight, a puff of light)', () => {
    const { lead, pops } = course();
    lead.start();
    run(lead, 1, () => LEAD_HOME);
    run(lead, 0.1, () => ({ x: LEAD_HOME.x + AWAY_R + 10, z: LEAD_HOME.z }));
    expect(lead.phase()).toBe('home');
    expect(lead.last().end).toBe('away');
    expect(pops).toHaveLength(1);
  });

  it('the grotto found (by the heroine): glad FOUND_S, flashing, then back home; she never finds it herself', () => {
    const { lead, glows } = course();
    lead.start();
    const follow = behind(lead);
    run(lead, len / LEAD_SPEED + 0.5, follow);
    const hold = follow();
    // inside, the flag not set: she stays inside, whatever time passes short of INSIDE_MAX_S
    run(lead, INSIDE_MAX_S - 1, () => hold);
    expect(lead.phase()).toBe('inside');
    const g0 = glows.length;
    run(lead, 0.1, () => hold, { found: true, busy: false });
    expect(lead.phase()).toBe('glad');
    expect(lead.last().end).toBe('found');
    run(lead, FOUND_S, () => hold, { found: true, busy: false });
    expect(glows.length).toBeGreaterThan(g0);
    expect(lead.phase()).toBe('back');
    run(lead, len / BACK_SPEED + 1, () => hold, { found: true, busy: false });
    expect(lead.phase()).toBe('home');
  });

  it('something else begins (a talk, a task, a scene): over, she goes back', () => {
    const { lead } = course();
    lead.start();
    const follow = behind(lead);
    run(lead, 3, follow);
    run(lead, 0.1, follow, { found: false, busy: true });
    expect(['back', 'home']).toContain(lead.phase());
    expect(lead.last().end).toBe('busy');
  });

  it('home(): at home at once wherever she is, looking as she does there; nothing more from home', () => {
    const { lead, moves, pops } = course();
    lead.start();
    run(lead, 3, behind(lead));
    lead.home('recalled');
    expect(lead.phase()).toBe('home');
    expect(lead.last().end).toBe('recalled');
    expect(moves[moves.length - 1]).toEqual({ at: { x: LEAD_HOME.x, z: LEAD_HOME.z }, face: null });
    expect(pops).toHaveLength(1);
    lead.home('left');
    expect(pops).toHaveLength(1);
  });
});

describe('the sea calls home whoever an episode took away before any talk (./index.ts, the lead\'s condition 4 of 2026-12-04)', () => {
  const src = readFileSync(join(__dirname, 'index.ts'), 'utf8');
  it('the residents away for an episode: Iskorka leading (PLAY-58), Bulk calling (PLAY-59)', () => {
    expect(src).toMatch(/const awayOf = \(n: Npc\) => \(n === iskorka \? grottoLead : n === bulk \? echo : null\);/);
  });
  it('every talk of a character goes through talkTo, which calls them home first', () => {
    expect(src.match(/dialogue\.talk\(/g)).toHaveLength(1);
    expect(src).toMatch(/const talkTo = \(n: Npc\) => \{ awayOf\(n\)\?\.recall\(\); void dialogue\.talk\(n\); \};/);
    expect(src).toMatch(/talkSpot\(n, \(\) => finished\(n\), \(\) => talkTo\(n\)\)/);
    expect(src).toMatch(/talk: \(id\) => talkTo\(npc\(id\)\)/);
  });
  it('their talk is on only at home; a tap on them while away is their episode\'s, before anything else of the world', () => {
    // (and none while Pantsyr's voyage holds them, ./voyage-play.ts)
    expect(src).toMatch(/a = awayOf\(n\);[\s\S]{0,200}return a \? \{ \.\.\.s, on: \(\) => a\.home\(\) && free\(\) \}/);
    expect(src).toMatch(/tap: \(screenDist\) => player\.tap\(screenDist\) \|\| voyage\.tap\(screenDist\) \|\| grottoLead\.tap\(screenDist\) \|\| echo\.tap\(screenDist\)/);
  });
});
