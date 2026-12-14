// @vitest-environment happy-dom
/**
 * The pond alive (./pond.ts): rings only on its water, each running out and fading, coming back off the shore; the
 * oldest giving way; pebbles on its bed and vines off the paths; nothing of it drawn where the mushroom king stands.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { QUESTS } from './quests';
import { POND, pathDist } from './terrain';
import { NEAR_POND, PAD, RING_LIFE, RING_SPEED, RIPPLES, SHORE_R, addRipple, padRide, onWater, pebbleSpots, pondRipples, ringHeight, vineSpots } from './pond';

const clear = () => { for (const r of pondRipples.value) r.set(0, 0, -100, 0); };
beforeEach(clear);

describe('the rings on the water', () => {
  it('begin only on the water', () => {
    expect(addRipple(POND.x, POND.z, 1, 0)).toBe(true);
    expect(addRipple(POND.x + POND.r + 2, POND.z, 1, 0)).toBe(false);
    expect(onWater(POND.x + SHORE_R + 0.01, POND.z)).toBe(false);
  });
  it('run out from where they began and fade with their age', () => {
    addRipple(POND.x, POND.z, 1, 0);
    // at 1 s the front is RING_SPEED m out: the water moves there, not at twice that
    const at = (d: number, t: number) => Math.max(...Array.from({ length: 21 }, (_, i) => Math.abs(ringHeight(POND.x + d + (i - 10) * 0.02, POND.z, t))));
    expect(at(RING_SPEED, 1)).toBeGreaterThan(0.3);
    expect(at(RING_SPEED * 2, 1)).toBeLessThan(0.01);
    expect(at(RING_SPEED * 2, 2)).toBeLessThan(at(RING_SPEED, 1));       // fading
    expect(ringHeight(POND.x + RING_SPEED * 1.5, POND.z, RING_LIFE + 0.1)).toBe(0); // gone
  });
  it('come back off the shore once the front reaches it', () => {
    const sx = POND.x + SHORE_R - 1;                                      // 1 m off the shore
    addRipple(sx, POND.z, 1, 0);
    // a point 1 m inside the source: the direct ring passes at 1/RING_SPEED s; the echo (mirror 1 m past the shore,
    // 3 m off the point) at 3/RING_SPEED s - without the shore nothing would be there then
    const p = sx - 1, t = 3 / RING_SPEED;
    const peak = Math.max(...Array.from({ length: 21 }, (_, i) => Math.abs(ringHeight(p, POND.z, t + (i - 10) * 0.01))));
    expect(peak).toBeGreaterThan(0.05);
  });
  it('are at most RIPPLES at once: the oldest gives way', () => {
    for (let i = 0; i < RIPPLES + 3; i++) addRipple(POND.x + (i % 3) * 0.5, POND.z, 1, i * 0.01);
    expect(pondRipples.value.filter((r) => r.w > 0)).toHaveLength(RIPPLES);
    expect(Math.min(...pondRipples.value.map((r) => r.z))).toBeCloseTo(0.03, 5);
  });
});

describe('the pond\'s things', () => {
  it('pebbles lie on its bed, under the water', () => {
    for (const p of pebbleSpots()) expect(Math.hypot(p.x - POND.x, p.z - POND.z)).toBeLessThan(SHORE_R);
  });
  it('vines stand on its bank, off the paths, leaning over the water', () => {
    const vs = vineSpots();
    expect(vs.length).toBeGreaterThanOrEqual(3);
    for (const v of vs) {
      expect(pathDist(v.x, v.z)).toBeGreaterThanOrEqual(3);
      expect(Math.hypot(v.x + Math.sin(v.lean) * 2.6 - POND.x, v.z + Math.cos(v.lean) * 2.6 - POND.z)).toBeLessThan(POND.r);
    }
  });
  it('none of them is drawn where the mushroom king stands (the heaviest point on the S22)', () => {
    const king = QUESTS.find((q) => q.id === 'mushking')!;
    // the camera stands some 6 m behind her at the king: even towards the pond it is farther than NEAR_POND
    expect(Math.hypot(king.x - POND.x, king.z - POND.z) - 6).toBeGreaterThan(NEAR_POND);
  });
});

describe('the pads ride the rings', () => {
  const at = (t: number, dx = 0, dz = 0) => padRide(POND.x + dx, POND.z + dz, t);
  it('lie flat on still water', () => {
    expect(at(1)).toEqual({ lift: 0, sx: 0, sz: 0 });
  });
  it('dip into the pit where a ring begins, then are lifted by its rim running under them', () => {
    addRipple(POND.x, POND.z, 1, 0);
    expect(at(0).lift).toBeCloseTo(-PAD.down, 5);
    const later = Array.from({ length: 60 }, (_, i) => at(0.5 + i * 0.02, 1.2).lift);
    expect(Math.max(...later)).toBeGreaterThan(0.03);
    expect(Math.max(...later)).toBeLessThanOrEqual(PAD.up);
  });
  it('tilt away along the way the wave passes, never past their most, and rest when the ring is gone', () => {
    addRipple(POND.x, POND.z, 1, 0);
    const passing = Array.from({ length: 60 }, (_, i) => at(0.5 + i * 0.02, 1.2));
    expect(Math.max(...passing.map((p) => Math.abs(p.sx)))).toBeGreaterThan(0.05);
    for (const p of passing) { expect(Math.abs(p.sx)).toBeLessThanOrEqual(PAD.most); expect(Math.abs(p.sz)).toBeLessThan(0.02); }
    expect(at(RING_LIFE + 0.1, 1.2)).toEqual({ lift: 0, sx: 0, sz: 0 });
  });
});
