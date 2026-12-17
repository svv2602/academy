// @vitest-environment happy-dom
/**
 * The leap «Хто далі» (./leap.ts, ./leap-play.ts, layout.ts LEAP): the rules in numbers, the place - the strip off the windmill
 * island's edge that nothing else uses - and what the ground there is for her and for the clouds around.
 */
import { describe, expect, it, vi } from 'vitest';
import { AVOID } from './lanes';
import { CASTLE, ISLANDS, leapKeepPlaces, LANDMARKS, LEAP, MILLS, MILL, NOOKS, OBSERVATORY, POTION_NOOK, RAIL, SHIP, TREE_ARCH, leapAt, leapFrame, type Place } from './layout';
import { keepPlaces } from './life';
import { placeTrees } from './scenery';
import { APEX, BACK_S, FLIGHT_S, REACH, arcY, bestOf, inWindow, isRecord, landingU, leapSide, metres } from './leap';
import { bridgeAt, height, islandAt, keepOn, leapPart, leapPath, nookAt, nookWayAt, onGround, pathDist } from './terrain';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

const d = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
/** The points of a rectangle of the leap's frame, a metre apart, and a margin of `m` round it. */
const grid = (u0: number, u1: number, hw: number, m = 0): Place[] => {
  const out: Place[] = [];
  for (let u = u0 - m; u <= u1 + m + 1e-6; u += 1) for (let i = 0; i <= 4; i++) out.push(leapAt(u, -hw - m + ((hw + m) * 2 * i) / 4));
  return out;
};

describe('the rules of the leap', () => {
  it('a jump pressed in the window lands on the field: the nearer to the line the farther, never short of the field or past it', () => {
    let prev = -1;
    for (let u = LEAP.windowFrom; u <= LEAP.line; u += 0.25) {
      const l = landingU(u);
      expect(l).toBeGreaterThanOrEqual(LEAP.fieldFrom);
      expect(l).toBeLessThanOrEqual(LEAP.fieldTo);
      expect(l).toBeGreaterThanOrEqual(prev);
      prev = l;
    }
    for (let u = LEAP.line; u <= LEAP.windowTo; u += 0.1) expect(landingU(u)).toBeGreaterThanOrEqual(LEAP.fieldFrom);
    expect(landingU(LEAP.line) - LEAP.line).toBeCloseTo(REACH.max, 5);
    expect(landingU(LEAP.windowFrom) - LEAP.line).toBeGreaterThanOrEqual(REACH.min);
    expect(landingU(LEAP.windowFrom) - LEAP.line).toBeLessThanOrEqual(REACH.min + 1);
  });

  it('the window is the last metres of the deck, the line is in it, and the bumper is past it', () => {
    expect(inWindow(LEAP.windowFrom - 0.01)).toBe(false);
    expect(inWindow(LEAP.line)).toBe(true);
    expect(inWindow(LEAP.windowTo)).toBe(true);
    expect(inWindow(LEAP.windowTo + 0.01)).toBe(false);
    expect(LEAP.windowTo).toBeLessThan(LEAP.deckTo);
    expect(LEAP.deckTo).toBeLessThan(LEAP.fieldFrom);
  });

  it('the distance is whole metres from the line, 1…99; a record beats the best before and the first leap is none', () => {
    expect(metres(LEAP.line + 12.4)).toBe(12);
    expect(metres(LEAP.line + 0.2)).toBe(1);
    expect(metres(LEAP.line + 500)).toBe(99);
    expect(isRecord(undefined, 9)).toBe(false);
    expect(isRecord(9, 9)).toBe(false);
    expect(isRecord(9, 10)).toBe(true);
    expect(bestOf(undefined, 7)).toBe(7);
    expect(bestOf(12, 7)).toBe(12);
  });

  it('the arc starts and ends on the deck and peaks at its middle; the flight and the way back are short', () => {
    expect(arcY(0)).toBe(0);
    expect(arcY(1)).toBe(0);
    expect(arcY(0.5)).toBeCloseTo(APEX, 5);
    expect(FLIGHT_S).toBeLessThanOrEqual(1.5);
    expect(BACK_S).toBeLessThanOrEqual(2);
  });

  it('where she is: the deck, the field, or neither', () => {
    expect(leapSide(leapAt(5).x, leapAt(5).z)).toBe('deck');
    expect(leapSide(leapAt(25).x, leapAt(25).z)).toBe('field');
    expect(leapSide(leapAt(14).x, leapAt(14).z)).toBeNull();
    expect(leapSide(leapAt(5, 6).x, leapAt(5, 6).z)).toBeNull();
    const f = leapFrame(leapAt(20, 1.5).x, leapAt(20, 1.5).z);
    expect(f.u).toBeCloseTo(20, 5);
    expect(f.w).toBeCloseTo(1.5, 5);
  });
});

describe('the place of the leap', () => {
  const deck = grid(LEAP.deckFrom + 1e-6, LEAP.deckTo - 1e-6, LEAP.deckW / 2 - 1e-6), field = grid(LEAP.fieldFrom + 1e-6, LEAP.fieldTo - 1e-6, LEAP.fieldW / 2 - 1e-6);
  const around = [...grid(LEAP.deckFrom + 2, LEAP.deckTo, LEAP.deckW / 2, 2), ...grid(LEAP.deckTo, LEAP.fieldTo, LEAP.fieldW / 2, 2)];

  it('starts at the windmill island\'s edge, on its flat top, and is clear of every other island, nook, way and bridge', () => {
    expect(d(leapAt(0), ISLANDS.mills)).toBeCloseTo(ISLANDS.mills.r - RAIL, 5);
    for (const p of around.filter((q) => leapFrame(q.x, q.z).u > 1.5)) {
      expect(islandAt(p.x, p.z), `island at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeNull();
      expect(nookAt(p.x, p.z)).toBeNull();
      expect(nookWayAt(p.x, p.z)).toBeNull();
      expect(bridgeAt(p.x, p.z)).toBeNull();
      expect(d(p, POTION_NOOK)).toBeGreaterThan(POTION_NOOK.r + 2);
    }
    for (const [id, i] of Object.entries(ISLANDS)) if (id !== 'mills') for (const p of around) expect(d(p, i), id).toBeGreaterThan(i.r + 2);
    for (const n of Object.values(NOOKS)) for (const p of around) expect(d(p, n)).toBeGreaterThan(n.r + 2);
  });

  it('keeps off everything standing: residents, finds, the mills, the castle, the airship, the lanes of the stars', () => {
    const mine = leapKeepPlaces();
    const others = keepPlaces().filter((k) => !mine.some((m) => m.x === k.x && m.z === k.z));
    for (const p of [...deck, ...field]) {
      for (const k of others) expect(d(p, k), `a place kept clear at ${k.x.toFixed(1)}, ${k.z.toFixed(1)}`).toBeGreaterThan(k.r);
      for (const a of AVOID) expect(d(p, a)).toBeGreaterThan(a.r - 0.01);
      for (const m of MILLS) expect(d(p, m)).toBeGreaterThan(MILL.towerR + 2);
      expect(d(p, CASTLE)).toBeGreaterThan(CASTLE.r + 2);
      expect(d(p, OBSERVATORY)).toBeGreaterThan(OBSERVATORY.r + 2);
      expect(d(p, SHIP)).toBeGreaterThan(SHIP.len / 2 + 2);
      expect(d(p, TREE_ARCH)).toBeGreaterThan(5);
      for (const l of Object.values(LANDMARKS)) expect(d(p, l)).toBeGreaterThan(4);
    }
  });

  it('is ground for her: the deck and the field always, the clouds between only while she is led over them, flat at the island\'s top', () => {
    for (const p of [...deck, ...field]) {
      expect(leapPart(p.x, p.z)).not.toBeNull();
      expect(height(p.x, p.z)).toBeCloseTo(LEAP.top, 1);
    }
    const gap = leapAt(14.5);
    expect(onGround(gap.x, gap.z)).toBe(false);
    leapPath.leaping = true;
    try {
      expect(leapPart(gap.x, gap.z)).toBe('gap');
      expect(height(gap.x, gap.z)).toBe(LEAP.top);
    } finally { leapPath.leaping = false; }
    expect(leapPart(gap.x, gap.z)).toBeNull();
  });

  it('keeps her on: off the deck\'s end she is stopped at its bumper, off its side she is put back, the open clouds are not for walking', () => {
    const p = leapAt(15, 0);
    keepOn(p, 0.4);
    const f = leapFrame(p.x, p.z);
    expect(f.u).toBeLessThanOrEqual(LEAP.deckTo + 1e-6);
    expect(f.u).toBeGreaterThan(LEAP.deckTo - 1);
    const q = leapAt(5, 3.5);
    keepOn(q, 0.4);
    expect(Math.abs(leapFrame(q.x, q.z).w)).toBeLessThanOrEqual(LEAP.deckW / 2 + 1e-6);
    const r = leapAt(30, 5.5);
    keepOn(r, 0.4);
    expect(Math.abs(leapFrame(r.x, r.z).w)).toBeLessThanOrEqual(LEAP.fieldW / 2 + 1e-6);
  });

  it('no tree or bush stands on the deck or on the way to it', () => {
    const { trees, bushes } = placeTrees();
    for (const t of [...trees, ...bushes]) for (const k of leapKeepPlaces()) expect(d(t, k)).toBeGreaterThan(k.r);
  });

  it('the path from the island to the deck has no wall: the rail of the island is open there', () => {
    expect(pathDist(leapAt(-2).x, leapAt(-2).z)).toBeGreaterThan(0);
  });
});
