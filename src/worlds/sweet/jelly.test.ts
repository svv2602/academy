import { describe, expect, it } from 'vitest';
import { GRAVITY } from '../../core/tuning';
import { handsAt, jumpApex } from '../../game/collections';
import { COLLECT, DAILY_PLACES } from './collect';
import { JELLY, JELLY_AT, LEVEL_SPEED, PRESS_WINDOW, SWEETS, SWEET_SLACK, TOP_LEVEL, inJelly, jellyAsks, jellyReward, landed, peakAt, profile, reachAt, timeToTouch } from './jelly';
import { BRIDGE, CAKE, CAROUSEL, CAVE, EASEL, FOUNTAIN, GUM_MACHINE, HALF, HOUSE, LANDMARKS, MILL, MYSTERY_SPOTS, SCALES_AT, SHRINE, SPAWN, TREE_ARCH, ZONES } from './layout';
import { AVOID, LANES } from './lanes';
import { groundFree, keepPlaces } from './life';
import { placeSweets } from './scenery';
import { inSlide } from './slide';
import { height, pathDist, riverDist } from './terrain';

const d = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const ring = (r: number) => Array.from({ length: 24 }, (_, i) => ({ x: JELLY_AT.x + Math.cos((i / 24) * 6.2832) * r, z: JELLY_AT.z + Math.sin((i / 24) * 6.2832) * r }));

describe('the place of the jelly trampoline', () => {
  it('lies in the meadow inside the edge, clear of the residents, places, stars, finds, ways, the river, the lanes and the slide', () => {
    const BUSY = [...Object.values(ZONES), ...Object.values(LANDMARKS), CAROUSEL, CAKE, CAVE as { x: number; z: number }, EASEL, FOUNTAIN, GUM_MACHINE, HOUSE, MILL, SCALES_AT, SPAWN, SHRINE, TREE_ARCH, BRIDGE];
    const pts = [JELLY_AT, ...ring(JELLY.r), ...ring(JELLY.r + 2.4)];
    const bad = pts.flatMap((p) => [
      Math.hypot(p.x, p.z) > HALF - 6 && 'the edge',
      BUSY.some((b) => d(b, p) < 5) && 'a resident or a place',
      [...MYSTERY_SPOTS, ...COLLECT.items, ...DAILY_PLACES].some((f) => d(f, p) < 5) && 'a star or a find',
      pathDist(p.x, p.z) < 5 && 'a way',
      riverDist(p.x, p.z) < 6 && 'the river',
      AVOID.some((a) => a.r < 20 && !(a.x === JELLY_AT.x && a.z === JELLY_AT.z) && d(a, p) < a.r) && 'a thing the lanes keep clear of',
      keepPlaces().some((k) => d(k, p) < k.r) && 'a kept place',
      inSlide(p.x, p.z, 4) && 'the slide',
    ].filter(Boolean).map((w) => `${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${w}`));
    expect(bad).toEqual([]);
  });

  it('is level enough for a jelly that has a skirt, and the lanes\' stars keep off it', () => {
    const hs = [JELLY_AT, ...ring(JELLY.r / 2), ...ring(JELLY.r)].map((p) => height(p.x, p.z));
    expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(0.35);
    const stars = LANES.flatMap((l) => (l as unknown as { stars?: { x: number; z: number }[] }).stars ?? []);
    expect(stars.filter((s) => inJelly(s.x, s.z, 1)).length).toBe(0);
  });

  it('the sweets and the flowers leave it free', () => {
    const put = Object.values(placeSweets()).flat();
    expect(put.filter((p) => inJelly(p.x, p.z)).map((p) => `${p.x}, ${p.z}`)).toEqual([]);
    expect(ring(JELLY.r - 0.5).some((p) => groundFree(p.x, p.z))).toBe(false);
  });
});

describe('the bounce', () => {
  it('a jump pressed near the touch is one level higher the next time, one not pressed one level lower - never under the softest, never over the highest', () => {
    expect(landed(1, 0.1)).toEqual({ good: true, level: 2 });
    expect(landed(2, PRESS_WINDOW)).toEqual({ good: true, level: 3 });
    expect(landed(3, PRESS_WINDOW + 0.01)).toEqual({ good: false, level: 2 });
    expect(landed(1, Infinity)).toEqual({ good: false, level: 1 });
    expect(landed(TOP_LEVEL, 0).level).toBe(TOP_LEVEL);
    // three good ones in a row from the first touch reach the top
    let l = 0;
    for (let i = 0; i < TOP_LEVEL; i++) l = landed(l, 0.2).level;
    expect(l).toBe(TOP_LEVEL);
  });

  it('every level goes up faster than the one under it', () => {
    LEVEL_SPEED.forEach((v, i) => { if (i) expect(v).toBeGreaterThan(LEVEL_SPEED[i - 1]); });
  });

  it('each sweet is within reach of its own level and out of the one under it: the three of them need three, four and the highest', () => {
    SWEETS.forEach((s, i) => {
      const need = i + 2;
      expect(reachAt(need), `sweet ${i} from level ${need}`).toBeGreaterThanOrEqual(s.h);
      expect(reachAt(need - 1), `sweet ${i} from level ${need - 1}`).toBeLessThan(s.h);
    });
    expect(SWEETS.map((s) => s.h)).toEqual([...SWEETS.map((s) => s.h)].sort((a, b) => a - b));
    // a plain jump of hers is under the first level's sweet: the game is the jelly's, not a hop's
    expect(handsAt(jumpApex(6.4, GRAVITY), 1) + SWEET_SLACK).toBeLessThan(SWEETS[0].h);
    expect(peakAt(1)).toBeGreaterThan(0);
  });

  it('the sweets hang over the jelly, a step off its middle, apart', () => {
    SWEETS.forEach((s) => expect(s.off).toBeLessThan(JELLY.r - 1));
    for (let i = 0; i < SWEETS.length; i++) for (let j = i + 1; j < SWEETS.length; j++) {
      expect(Math.hypot(Math.cos(SWEETS[i].turn) * SWEETS[i].off - Math.cos(SWEETS[j].turn) * SWEETS[j].off, Math.sin(SWEETS[i].turn) * SWEETS[i].off - Math.sin(SWEETS[j].turn) * SWEETS[j].off)).toBeGreaterThan(1.2);
    }
  });

  it('the slope runs from nothing at the rim to the top inside', () => {
    expect(profile(JELLY.r)).toBe(0);
    expect(profile(0)).toBeCloseTo(JELLY.rise);
    expect(profile(JELLY.r - JELLY.rim)).toBeCloseTo(JELLY.rise);
    expect(profile(JELLY.r - JELLY.rim / 2)).toBeGreaterThan(0);
  });

  it('time to touch: from the top of a jump of a level, the fall takes as long as the rise', () => {
    const v = LEVEL_SPEED[3];
    expect(timeToTouch(peakAt(3), 0, 0)).toBeCloseTo(v / GRAVITY, 5);
    expect(timeToTouch(0, -3, 0)).toBe(0);
    expect(timeToTouch(0.2, -2, 0.5)).toBe(0);
  });
});

describe('the day\'s marks', () => {
  it('the stars are given once a day, the card only while she has never played', () => {
    const s: { jelly?: { asked?: string; paid?: string; played?: true } } = {};
    expect(jellyAsks(s, '2026-12-17', false)).toBe(false);
    expect(jellyAsks(s, '2026-12-17', true)).toBe(true);
    s.jelly = { asked: '2026-12-17' };
    expect(jellyAsks(s, '2026-12-17', true)).toBe(false);
    expect(jellyAsks(s, '2026-12-18', true)).toBe(true);
    expect(jellyReward(s, '2026-12-17')).toBe(3);
    expect(jellyReward(s, '2026-12-17')).toBe(0);
    expect(jellyReward(s, '2026-12-16')).toBe(0);
    expect(jellyReward(s, '2026-12-18')).toBe(3);
    expect(jellyAsks(s, '2026-12-19', true)).toBe(false);
  });
});
