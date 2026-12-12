import { describe, expect, it } from 'vitest';
import { FIT, FIT_ITEM, GEAR, MODEL_IDS, OLD_REST, UPRIGHT } from './gear';

describe('the items fitted to the new heroine (./gear.ts loadGear)', () => {
  it('knows the old place and her size of every bone an item hangs on', () => {
    const bones = [...new Set(MODEL_IDS.map((id) => GEAR[id].bone as string))].sort();
    expect(Object.keys(OLD_REST).sort()).toEqual(bones);
    expect(Object.keys(FIT).sort()).toEqual(bones);
    for (const b of bones) expect(FIT[b]).toBeGreaterThan(0.5);
  });

  it('keeps upright only what stands on her head, and corrects only items that have a model', () => {
    for (const id of UPRIGHT) expect(GEAR[id].slot).toBe('head');
    for (const id of Object.keys(FIT_ITEM)) expect(MODEL_IDS).toContain(id);
    // a correction is a few centimetres and a size near hers, not a new place
    for (const f of Object.values(FIT_ITEM)) {
      for (const c of f.at ?? []) expect(Math.abs(c)).toBeLessThanOrEqual(0.1);
      expect(f.size ?? 1).toBeGreaterThan(0.6);
      expect(f.size ?? 1).toBeLessThanOrEqual(1.2);
    }
  });
});
