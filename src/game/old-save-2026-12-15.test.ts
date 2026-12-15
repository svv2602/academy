/**
 * A save from before the simplification of 2026-12-15 (the customer: «слишком много функционала»): the six potions gone, the
 * strong recipes, star dust, the special finds, the dew drop, the recipe of the day, the day's topics. Read, kept as they
 * were and written back; nothing of it is shown, spent or offered, and nothing falls.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, loadSave, storeSave, type Save } from '../core/save';
import { offerKinds } from './board-finds';
import { brewable, canBrew, shownRecipes, RECIPES } from './cauldron';
import { drink, left, tick } from './supplies';
import { stock } from './shop';

const data = new Map<string, string>();
const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); }, get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null };
beforeEach(() => { data.clear(); vi.stubGlobal('localStorage', storage); loadSave(); });
afterEach(() => { vi.unstubAllGlobals(); });

function oldSave(): Save {
  const s = defaultSave();
  for (const w of ['fairy', 'forest', 'hub']) (s.worlds as Record<string, unknown>)[w] = { quests: {}, final: false, starsTaken: [], flags: { got_clover: true }, pos: null };
  s.supplies = { speed: 2, jump: 1, glow: 3, funny: 1, compass: 1, rainbow: 2, firefly: 1, owl: 1 };
  s.effects = { speed: 20, rainbow: 5, firefly: 10 };
  s.stash = { stardust: 4, clover: 1, amber: 2, dew: 3, acorn: 2 };
  s.brewed = ['speed', 'rainbow3', 'firefly'];
  (s as unknown as Record<string, unknown>).recipeDay = '2026-12-10';
  (s as unknown as Record<string, unknown>).recipeShown = { day: '2026-12-10', id: 'jump' };
  s.train = { days: 2, last: '2026-12-10', paid: 1, drawn: 3, topics: { day: '2026-12-10', skills: ['add', 'sub', 'pattern'], dew: true } };
  return s;
}

describe('a save of before 2026-12-15', () => {
  it('is read and written back with what it had: the old potions, the old finds, the old marks', () => {
    storeSave(oldSave());
    const back = loadSave(), was = oldSave();
    expect(back.supplies).toEqual(was.supplies);
    expect(back.effects).toEqual(was.effects);
    expect(back.stash).toEqual(was.stash);
    expect(back.brewed).toEqual(was.brewed);
    expect(back.train?.topics).toEqual(was.train?.topics);
    expect((back.worlds.fairy.flags as Record<string, boolean>).got_clover).toBe(true);
    expect((back as unknown as Record<string, unknown>).recipeDay).toBe('2026-12-10');
  });

  it('shows no old recipe, spends nothing of the old finds, offers none of them, and the old effects stay untouched', () => {
    const s = oldSave();
    expect(shownRecipes(s).map((r) => r.id)).toEqual(['firefly']);       // the forest and the fairies open: the fireflies alone
    expect(canBrew(s, RECIPES[0])).toBe(false);                          // the old finds fill nothing of it
    expect(brewable(s)).toBeNull();
    expect(offerKinds(s).every((k) => !['stardust', 'clover', 'amber', 'dew'].includes(k))).toBe(true);
    tick(s, 100);
    expect(s.effects).toMatchObject({ speed: 20, rainbow: 5 });           // the four potions of the worlds run out; an old one is not touched
    expect(left(s, 'firefly' as never)).toBe(0);
    expect(stock(s, 'firefly')).toBe(1);
    expect(drink(oldSave(), 'firefly')).toEqual({ effect: 'firefly' });   // drinking the fireflies works as ever
  });
});
