/** The wings of the worlds (./world-wings.ts): a resident's, for a potion of its world and stars. */
import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { ceilingOf, OTHER_CEILING, OWN_CEILING } from './flight-wings';
import { GEAR, MODEL_IDS } from './gear';
import { BUILT } from './gear-shapes';
import { CATALOG } from './shop';
import { canTakeWings, offerNow, takeWings, WORLD_WINGS_IDS, wingsGiven, type WingsOffer } from './world-wings';

const LEAF: WingsOffer = { who: 'someone', wings: 'wings_leaf', potion: 'firefly', price: 20 };

describe('the wings of the worlds', () => {
  it('the potion and the stars go, the wings are hers; then it offers them no more', () => {
    const s = defaultSave();
    s.stars = 25; s.supplies = { firefly: 2 };
    expect(canTakeWings(s, LEAF)).toBe(true);
    expect(takeWings(s, LEAF)).toBe(true);
    expect([s.stars, s.supplies.firefly, s.owned]).toEqual([5, 1, ['wings_leaf']]);
    expect(wingsGiven(s, LEAF)).toBe(true);
    expect(takeWings(s, LEAF)).toBe(false);
    expect(s.owned).toEqual(['wings_leaf']);
  });

  it('something short: nothing goes, nothing is lost', () => {
    const s = defaultSave();
    s.stars = 19; s.supplies = { firefly: 1 };
    expect(takeWings(s, LEAF)).toBe(false);
    expect([s.stars, s.supplies.firefly, s.owned]).toEqual([19, 1, []]);
    s.stars = 40; s.supplies = {};
    expect(takeWings(s, LEAF)).toBe(false);
    expect([s.stars, s.owned]).toEqual([40, []]);
  });

  it('the last potion of the kind leaves no empty entry in the stock', () => {
    const s = defaultSave();
    s.stars = 20; s.supplies = { firefly: 1 };
    expect(takeWings(s, LEAF)).toBe(true);
    expect(s.supplies).toEqual({});
    expect(s.stars).toBe(0);
  });

  it('its words of offering - once a game', () => {
    const ws = { flags: {} as Record<string, boolean> };
    expect(offerNow(ws, LEAF)).toBe(true);
    expect(offerNow(ws, LEAF)).toBe(false);
  });

  it('each pair is worn on the back, built by code, never sold, and lifts to 6 m in its own world, 4 elsewhere', () => {
    const worlds = { wings_leaf: 'forest', wings_fin: 'sea', wings_caramel: 'sweet', wings_cloud: 'sky' } as const;
    for (const id of WORLD_WINGS_IDS) {
      expect(GEAR[id].slot).toBe('wings');
      expect(MODEL_IDS).toContain(id);
      const item = CATALOG.find((c) => c.id === id)!;
      expect(item.price).toBeUndefined();
      expect(item.reward).toBe('trade');
      const g = BUILT[id]();
      expect(g.getObjectByName('wing_l') && g.getObjectByName('wing_r')).toBeTruthy();
      expect(ceilingOf(id, worlds[id])).toBe(OWN_CEILING);
      expect(ceilingOf(id, 'fairy')).toBe(OTHER_CEILING);
      expect(ceilingOf(id, 'hub')).toBe(OWN_CEILING);
    }
  });
});
