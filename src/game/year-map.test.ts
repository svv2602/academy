/** «Карта року» (./year-map.ts): a sticker a cell, the states of a cell, the customs opened once, the page's rule. */
import { describe, expect, it } from 'vitest';
import { yearOf } from '../core/save';
import { CUSTOMS, STICKERS, YEAR_REQUESTS, YEAR_SEASONS, YEAR_WORLDS, cellState, customsOpen, meetCustom, yearKey, yearShown } from './year-map';

const save = (year: Record<string, unknown> = {}, final = false) => ({ year, worlds: { fairy: { final } } }) as never;

describe('the map of the year', () => {
  it('has a sticker for every world in every season, twenty, each of its own picture', () => {
    const keys = YEAR_WORLDS.flatMap((w) => YEAR_SEASONS.map((s) => yearKey(w, s)));
    expect(keys).toHaveLength(20);
    expect(Object.keys(STICKERS).sort()).toEqual([...keys].sort());
    expect(new Set(Object.values(STICKERS).map((s) => s.art)).size).toBe(20);
    for (const r of YEAR_REQUESTS) expect(keys).toContain(r);
  });

  it('the forest\'s spring and autumn requests wait on the map once the forest is done (they were clouds)', () => {
    // src/worlds/forest/spring-request.ts SPRING_KEY, autumn-request.ts AUTUMN_KEY
    for (const key of ['forest:spring', 'forest:autumn']) expect(YEAR_REQUESTS).toContain(key);
  });

  it('the forest\'s summer request, «Ягоди», waits on the map once the forest is done', () => {
    // src/worlds/forest/summer-request.ts SUMMER_KEY
    expect(YEAR_REQUESTS).toContain('forest:summer');
  });

  it('the first world\'s spring, summer and autumn requests, «Писанка», «Вінок» and «Листя», wait on the map once the world is done', () => {
    // src/worlds/fairy/year-requests.ts SPRING_KEY, SUMMER_KEY, AUTUMN_KEY
    for (const key of ['fairy:spring', 'fairy:summer', 'fairy:autumn']) expect(YEAR_REQUESTS).toContain(key);
    expect(cellState(save({}, true), 'fairy', 'spring')).toBe('waits');
  });

  it('a cell: got once its sticker is in the save; waits once its request is made and its world done; else a cloud', () => {
    expect(cellState(save(), 'fairy', 'winter')).toBe('cloud');
    expect(cellState(save({}, true), 'fairy', 'winter')).toBe('waits');
    // a cell whose request is not made yet stays a cloud, its world done or not (the first world's summer until its wreath)
    const unmade = YEAR_SEASONS.find((x) => !YEAR_REQUESTS.includes(yearKey('fairy', x)));
    if (unmade) expect(cellState(save({}, true), 'fairy', unmade)).toBe('cloud');
    expect(cellState(save({ stickers: { 'fairy:winter': true } }), 'fairy', 'winter')).toBe('got');
  });

  it('a custom opens once, by a known id only; the page shows once a sticker or a custom is there', () => {
    const s = { year: undefined } as { year?: { customs?: Record<string, true> } };
    expect(yearShown(s as never)).toBe(false);
    expect(meetCustom(s as never, 'nope')).toBe(false);
    expect(meetCustom(s as never, 'koliadky')).toBe(true);
    expect(meetCustom(s as never, 'koliadky')).toBe(false);
    expect(customsOpen(s as never)).toEqual(['koliadky']);
    expect(yearShown(s as never)).toBe(true);
    expect(yearShown({ year: { stickers: { 'fairy:winter': true } } } as never)).toBe(true);
    expect(CUSTOMS.map((c) => c.id)).toEqual(['koliadky', 'sviatvechir', 'oak_spring', 'oak_autumn']);
  });

  it('the save keeps the customs met by their ids and drops what is not one', () => {
    expect(yearOf({ customs: { koliadky: true, sviatvechir: false, 'Bad Key': true, x: 1 } })).toEqual({ customs: { koliadky: true } });
  });
});
