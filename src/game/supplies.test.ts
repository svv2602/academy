import { beforeEach, describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { STOCK_MAX, SUPPLIES, POTION_IDS, buy, priceOf, stock } from './shop';
import { EFFECT_IDS, EFFECT_MAX, EFFECT_SECONDS, drink, left, refusal, tick } from './supplies';

// The potions of the worlds (decision of 2026-11-19, four of them since 2026-12-15): brewed, drunk from the stock, a minute of play each.
let s: Save;
beforeEach(() => { s = defaultSave(); });

describe('the shop sells the helpers again and again, the potions not at all (src/game/shop.ts)', () => {
  it('what is for sale: the owl 15, the abacus 20', () => {
    expect(Object.fromEntries(SUPPLIES.map((x) => [x.id, x.price]))).toEqual({ owl: 15, abacus: 20 });
  });

  it('each purchase takes the price and adds one to the stock; a potion is not for sale', () => {
    s.stars = 60;
    expect(buy(s, 'owl')).toBe(true);
    expect(buy(s, 'owl')).toBe(true);
    expect([s.stars, stock(s, 'owl'), s.owned]).toEqual([30, 2, []]);
    expect(buy(s, 'cloud')).toBe(false);
    expect(s.stars).toBe(30);
  });

  it('no more than STOCK_MAX of one kind', () => {
    s.stars = 1000;
    for (let i = 0; i < STOCK_MAX; i++) expect(buy(s, 'owl')).toBe(true);
    expect(buy(s, 'owl')).toBe(false);
    expect([stock(s, 'owl'), s.stars]).toEqual([STOCK_MAX, 1000 - STOCK_MAX * 15]);
  });

  it('a supply costs its own price on every day', () => {
    for (const x of SUPPLIES) expect(priceOf(s, x.id), x.id).toBe(x.price);
  });

  it('a damaged count is none; the stock of a potion that is gone is read as it stands', () => {
    for (const bad of [-1, 1.5, '3', null]) { s.supplies = { cloud: bad as never }; expect(stock(s, 'cloud')).toBe(0); }
    s.supplies = { speed: 2 };
    expect(stock(s, 'speed' as never)).toBe(2);
  });
});

describe('drinking', () => {
  beforeEach(() => { s.supplies = { firefly: 2, bubbles: 1, light: 1, cloud: 3 }; });

  it('the potions are the four of the worlds, their effects the same four', () => {
    expect([...POTION_IDS].sort()).toEqual([...EFFECT_IDS].sort());
    expect([...POTION_IDS].sort()).toEqual(['bubbles', 'cloud', 'firefly', 'light']);
  });

  it('one less in the stock and a minute of its effect; the last one empties its place', () => {
    expect(drink(s, 'firefly')).toEqual({ effect: 'firefly' });
    expect([stock(s, 'firefly'), left(s, 'firefly')]).toEqual([1, EFFECT_SECONDS]);
    expect(drink(s, 'bubbles')).toEqual({ effect: 'bubbles' });
    expect('bubbles' in s.supplies!).toBe(false);
  });

  it('the same again adds a minute, no more than EFFECT_MAX; at the full time it is not spent', () => {
    s.supplies = { cloud: 5 };
    for (let i = 0; i < 3; i++) drink(s, 'cloud');
    expect(left(s, 'cloud')).toBe(EFFECT_MAX);
    expect(drink(s, 'cloud')).toEqual({ refused: 'full' });
    expect(stock(s, 'cloud')).toBe(2);
    tick(s, 30);
    drink(s, 'cloud');
    expect(left(s, 'cloud')).toBe(EFFECT_MAX);
  });

  it('none left: not drunk, nothing written', () => {
    s.supplies = {};
    expect(refusal(s, 'light')).toBe('none');
    expect(drink(s, 'light')).toEqual({ refused: 'none' });
    expect(s.effects).toBeUndefined();
  });
});

describe('the time of play', () => {
  it('runs down; the ones that end are told once and leave the save; an effect of a potion that is gone stays as it was', () => {
    s.effects = { cloud: 60, light: 10, speed: 5 };
    expect(tick(s, 10)).toEqual(['light']);
    expect(s.effects).toEqual({ cloud: 50, speed: 5 });
    expect(tick(s, 0)).toEqual([]);
    expect(tick(s, -5)).toEqual([]);
    expect(tick(s, 50)).toEqual(['cloud']);
    expect(s.effects).toEqual({ speed: 5 });
  });
});
