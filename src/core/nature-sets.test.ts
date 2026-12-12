/** The sounds of nature (./nature-dsp.ts, ./nature-sets.ts): the same on every device, loops without a seam, the night. */
import { describe, expect, it } from 'vitest';
import { BED_S, RATE } from './nature-dsp';
import { BEDS, CALLS, NATURE, renderMix } from './nature-sets';

const peak = (b: Float32Array) => b.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (b: Float32Array, from = 0, to = b.length) => { let s = 0; for (let i = from; i < to; i++) s += b[i] * b[i]; return Math.sqrt(s / (to - from)); };

describe('the sounds of nature', () => {
  it('every place of the game has its set, each bed and call made', () => {
    expect(Object.keys(NATURE).sort()).toEqual(['fairy', 'forest', 'glade', 'hub', 'reserve:desert', 'reserve:forest', 'reserve:polar', 'reserve:shore', 'reserve:steppe', 'reserve:yard', 'sea', 'sky', 'sweet']);
    for (const set of Object.values(NATURE)) {
      for (const b of set.beds) expect(BEDS[b.id]).toBeTypeOf('function');
      for (const c of set.calls) { expect(CALLS[c.id]).toBeTypeOf('function'); expect(c.every[0]).toBeLessThan(c.every[1]); }
    }
  });

  it('a bed is a loop of BED_S s, mono, its end running into its start without a click', () => {
    for (const [id, make] of Object.entries(BEDS)) {
      const b = make(7);
      expect(b.length, id).toBe(BED_S * RATE);
      const step = Math.abs(b[0] - b[b.length - 1]), typical = rms(b) * 2;
      expect(step, `${id}: the jump at the loop point`).toBeLessThan(Math.max(typical, 0.05));
      expect(peak(b), id).toBeLessThanOrEqual(0.71);
    }
  });

  it('no place has a constant bed of noise (the customer of 2026-12-08 17:5x): gusts, a hum, crickets only', () => {
    for (const set of Object.values(NATURE)) for (const b of set.beds) expect(['gusts', 'gustsHigh', 'hum', 'crickets']).toContain(b.id);
  });

  it('the same seed, the same sound', () => {
    const a = renderMix(NATURE.fairy, 0, 3, 5), b = renderMix(NATURE.fairy, 0, 3, 5);
    expect(Array.from(a.l.slice(0, 500))).toEqual(Array.from(b.l.slice(0, 500)));
  });

  it('by night the birds of the meadow are gone and the crickets sing; the sea is under water day and night', () => {
    expect(NATURE.fairy.calls.filter((c) => c.id.startsWith('bird')).every((c) => c.night === 0)).toBe(true);
    expect(NATURE.fairy.beds.find((b) => b.id === 'crickets')).toMatchObject({ day: 0 });
    expect(NATURE.sea.beds.map((b) => b.id)).toEqual(['hum']);
    const day = renderMix(NATURE.fairy, 0, 4), night = renderMix(NATURE.fairy, 1, 4);
    for (const m of [day, night]) { expect(rms(m.l)).toBeGreaterThan(0.01); expect(peak(m.l)).toBeLessThanOrEqual(0.95); }
  });
});
