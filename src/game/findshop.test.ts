/** The shop's finds (./findshop.ts, PLAY-40): a kind found once in the book, 3 stars each, 5 a day, into the stash. */
import { describe, expect, it } from 'vitest';
import { defaultSave, worldState } from '../core/save';
import type { CollectKinds } from './collections';
import { FIND_DAY_MAX, FIND_PRICES, boughtToday, buyFind, cannotBuyFind, findsForSale, findsSaid, leftToday, markFindsSaid, type FindWorlds } from './findshop';
import { STASH_MAX } from './stash';

const kinds = (...k: string[]): CollectKinds => ({ items: k.map((kind) => ({ kind: kind as never })) });
const WORLDS: FindWorlds = [
  { id: 'fairy', collect: kinds('mushroom', 'mushroom', 'acorn', 'piece') },
  { id: 'hub', collect: kinds('treefeather') },
  { id: 'forest', collect: kinds('cone', 'berry') },
  { id: 'sea' },
];
const DAY = '2026-11-30';

function save(stars = 100) {
  const s = defaultSave();
  s.stars = stars;
  worldState(s, 'fairy').found = [1, 3];      // a mushroom and a piece of the picture
  worldState(s, 'forest').found = [1];        // a bilberry
  return s;
}

describe('what is for sale', () => {
  it('the kinds of sets found in the book, in the order of the worlds; never a piece of the picture; none found - none', () => {
    expect(findsForSale(save(), WORLDS)).toEqual(['mushroom', 'berry']);
    expect(findsForSale(defaultSave(), WORLDS)).toEqual([]);
    const s = save();
    s.worlds.fairy.found = [9, 1.5, 'x' as never];     // numbers out of the list or broken: nothing
    expect(findsForSale(s, WORLDS)).toEqual(['berry']);
  });

  it('only what the book holds: a find of the day or grown again in the stash alone does not open its kind', () => {
    const s = save();
    s.stash = { cone: 4, treefeather: 2 };
    expect(findsForSale(s, WORLDS)).toEqual(['mushroom', 'berry']);
  });
});

describe('a purchase', () => {
  it('the price of its tier, one more in the stash, the day counted; nothing in the book', () => {
    const s = save(10);
    expect(buyFind(s, WORLDS, 'mushroom', DAY)).toBe(true);
    expect(s.stars).toBe(10 - FIND_PRICES.rare);      // a mushroom is rare (PLAY-41)
    expect(s.stash).toEqual({ mushroom: 1 });
    expect(s.findBuy).toEqual({ day: DAY, n: 1 });
    expect(s.worlds.fairy.found).toEqual([1, 3]);
  });

  it('5 a day in all kinds; the next day anew', () => {
    const s = save();
    for (let i = 0; i < FIND_DAY_MAX; i++) expect(buyFind(s, WORLDS, i % 2 ? 'berry' : 'mushroom', DAY)).toBe(true);
    expect(leftToday(s, DAY)).toBe(0);
    expect(cannotBuyFind(s, 'berry', DAY)).toBe('day');
    expect(buyFind(s, WORLDS, 'berry', DAY)).toBe(false);
    expect(s.stars).toBe(100 - FIND_DAY_MAX * FIND_PRICES.rare);   // mushrooms and bilberries: both rare
    expect(leftToday(s, '2026-12-01')).toBe(FIND_DAY_MAX);
    expect(buyFind(s, WORLDS, 'berry', '2026-12-01')).toBe(true);
    expect(s.findBuy).toEqual({ day: '2026-12-01', n: 1 });
  });

  it('refused, nothing changed: too few stars, a kind not found, the stash full of it', () => {
    const s = save(2);
    expect(cannotBuyFind(s, 'mushroom', DAY)).toBe('stars');
    expect(buyFind(s, WORLDS, 'mushroom', DAY)).toBe(false);
    s.stars = 50;
    expect(buyFind(s, WORLDS, 'cone', DAY)).toBe(false);
    s.stash = { mushroom: STASH_MAX };
    expect(cannotBuyFind(s, 'mushroom', DAY)).toBe('full');
    expect(buyFind(s, WORLDS, 'mushroom', DAY)).toBe(false);
    expect(s.stars).toBe(50);
    expect(s.findBuy).toBeUndefined();
  });

  it('a broken count of the day is mended where read', () => {
    const s = save();
    s.findBuy = { day: DAY, n: 'x' as never };
    expect(boughtToday(s, DAY)).toBe(0);
    s.findBuy = { day: DAY, n: 40 };
    expect(boughtToday(s, DAY)).toBe(FIND_DAY_MAX);
  });
});

describe('the cat\'s word of the tab', () => {
  it('once a day: kept over the purchases of the day, anew the next day', () => {
    const s = save();
    expect(findsSaid(s, DAY)).toBe(false);
    markFindsSaid(s, DAY);
    buyFind(s, WORLDS, 'mushroom', DAY);
    expect(s.findBuy).toEqual({ day: DAY, n: 1, said: true });
    expect(findsSaid(s, DAY)).toBe(true);
    expect(findsSaid(s, '2026-12-01')).toBe(false);
    buyFind(s, WORLDS, 'mushroom', '2026-12-01');
    expect(s.findBuy).toEqual({ day: '2026-12-01', n: 1 });
  });
});
