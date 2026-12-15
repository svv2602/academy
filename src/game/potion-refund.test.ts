/** The stars paid back for the potions the game no longer has: once, silent, the stock itself kept. */
import { describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { GONE_MARK, GONE_PRICE, goneWorth, refundGonePotions } from './potion-refund';
import { markOf } from './marks';
import { POTION_IDS } from './shop';
import { RECIPES } from './cauldron';

const fairy = (s: Save) => { s.worlds.fairy = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null } as never; return s; };
const old = (): Save => {
  const s = fairy(defaultSave());
  s.stars = 100;
  s.supplies = { speed: 2, jump: 1, funny: 1, glow: 3, compass: 1, rainbow: 2, firefly: 4, owl: 1 };   // the old shop's stock
  return s;
};

describe('the potions of the old shop paid back in stars', () => {
  it('pays each kind that went out at its old price: 2x25 + 25 + 20 + 3x30 + 30, the rest of the stock not counted', () => {
    expect(goneWorth(old())).toBe(2 * 25 + 25 + 20 + 3 * 30 + 30);
    expect(Object.keys(GONE_PRICE).sort()).toEqual(['compass', 'funny', 'glow', 'jump', 'speed']);
  });

  it('adds the stars exactly once over two loads, keeps the stock as it was and marks it in the first world', () => {
    const s = old(), before = { ...s.supplies };
    expect(refundGonePotions(s)).toBe(215);
    expect(s.stars).toBe(315);
    expect(refundGonePotions(s)).toBe(0);
    expect(s.stars).toBe(315);
    expect(s.supplies).toEqual(before);
    expect(markOf(s.worlds.fairy, GONE_MARK)?.v).toBe('215');
  });

  it('is done once over a stored and read-back save too (the mark is in the save)', () => {
    const s = old();
    refundGonePotions(s);
    const back = JSON.parse(JSON.stringify(s)) as Save;
    expect(refundGonePotions(back)).toBe(0);
    expect(back.stars).toBe(315);
  });

  it('changes nothing for a save with no stock, an empty one, or zeros and damaged counts; a new game gets no world entry', () => {
    const none = fairy(defaultSave()); none.stars = 7;
    expect(refundGonePotions(none)).toBe(0); expect(none.stars).toBe(7); expect(markOf(none.worlds.fairy, GONE_MARK)).toBeNull();
    const zeros = fairy(defaultSave()); zeros.stars = 7;
    zeros.supplies = { speed: 0, jump: -2, funny: 1.5, glow: 'x' as never, compass: NaN, firefly: 3 };
    expect(refundGonePotions(zeros)).toBe(0); expect(zeros.stars).toBe(7);
    const fresh = defaultSave();
    expect(refundGonePotions(fresh)).toBe(0);
    expect(fresh.worlds.fairy).toBeUndefined();
  });

  it('never pays back a potion the game still has: the four of the worlds, drunk and brewed', () => {
    for (const id of Object.keys(GONE_PRICE)) {
      expect((POTION_IDS as readonly string[]).includes(id), `${id} is still drunk`).toBe(false);
      expect(RECIPES.some((r) => r.gives === id), `${id} is still brewed`).toBe(false);
    }
    const s = fairy(defaultSave()); s.stars = 5;
    s.supplies = { bubbles: 2, firefly: 2, light: 2, cloud: 2 };
    expect(refundGonePotions(s)).toBe(0); expect(s.stars).toBe(5);
  });
});
