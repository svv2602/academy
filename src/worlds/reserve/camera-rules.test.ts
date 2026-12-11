/**
 * The trail camera's rules (./camera-rules.ts, WORLD-34): the pictures of a land are its animals, 6-10 of them, three
 * kinds, each kind there, one the most - always one answer; the gap by the level; the camera's state by the days,
 * the first time at once.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '../../core/rng';
import { ANIMALS, CAMERA_LANDS, cameraValue, developed, readCamera, shotsOf } from './camera-rules';

describe('the pictures of a land', () => {
  it.each([1, 2, 3, 4, 5])('level %i: the land\'s three kinds, 6-10 pictures, one kind the most', (level) => {
    for (const land of CAMERA_LANDS) for (let i = 0; i < 200; i++) {
      const s = shotsOf(land, level, createRng(`cam-${land}-${level}-${i}`));
      expect([...s.kinds].sort()).toEqual([...ANIMALS[land]].sort());
      expect(s.row.length).toBeGreaterThanOrEqual(6);
      expect(s.row.length).toBeLessThanOrEqual(10);
      expect(Math.max(...s.counts), 'the longest row of the window (tools/reserve-grey.mjs measures 8)').toBeLessThanOrEqual(8);
      expect(s.counts.reduce((a, b) => a + b, 0)).toBe(s.row.length);
      s.kinds.forEach((k, j) => expect(s.row.filter((x) => x === k)).toHaveLength(s.counts[j]));
      for (const c of s.counts) expect(c).toBeGreaterThanOrEqual(1);
      const top = Math.max(...s.counts), sorted = [...s.counts].sort((a, b) => b - a);
      expect(s.counts.filter((c) => c === top), 'one answer').toHaveLength(1);
      expect(sorted[0] - sorted[1]).toBeGreaterThanOrEqual(level <= 2 ? 2 : 1);
      expect(s.answer).toBe(s.kinds[s.counts.indexOf(top)]);
    }
  });

  it('every animal is one code point (no joined emoji), three different in a land', () => {
    for (const land of CAMERA_LANDS) {
      expect(new Set(ANIMALS[land]).size).toBe(3);
      for (const a of ANIMALS[land]) expect([...a], a).toHaveLength(1);
    }
  });
});

describe('the camera by the days', () => {
  const st = (phase: 'set' | 'ready' | 'seen', day = '2026-12-10') => readCamera({ v: cameraValue('forest', phase), day });
  it('reads its own values only', () => {
    expect(st('set')).toEqual({ land: 'forest', phase: 'set', day: '2026-12-10' });
    expect(readCamera({ v: 'yard:set', day: 'x' })).toBeNull();
    expect(readCamera({ v: 'forest:gone', day: 'x' })).toBeNull();
    expect(readCamera({ v: 'forest:set:1', day: 'x' })).toBeNull();
    expect(readCamera(null)).toBeNull();
  });
  it('the first time at once; then a later day; the clock back - nothing; ready or seen stay', () => {
    expect(developed(st('set'), '2026-12-10', true)).toBe(true);
    expect(developed(st('set'), '2026-12-10', false)).toBe(false);
    expect(developed(st('set'), '2026-12-11', false)).toBe(true);
    expect(developed(st('set'), '2026-12-09', false)).toBe(false);
    expect(developed(st('ready'), '2026-12-11', false)).toBe(false);
    expect(developed(st('seen'), '2026-12-11', false)).toBe(false);
    expect(developed(null, '2026-12-11', true)).toBe(false);
  });
});
