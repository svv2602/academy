import { afterEach, describe, expect, it } from 'vitest';
import { amuletDue, chooseSeason, chosenFor, forgetChoice, hasAmulet, medallionLit, stoneLit } from './amulet';
import { READY, SEASONS, placeSeason } from './season';

const bloomedHub = { hub: { quests: {}, final: false, starsTaken: [], flags: { bloomed: true }, pos: null } };

describe('the amulet «Колесо року» (WORLD-31 step 3)', () => {
  afterEach(forgetChoice);
  it('is due once the Tree has bloomed, and only until given', () => {
    expect(amuletDue({ worlds: {} } as never)).toBe(false);
    expect(amuletDue({ worlds: bloomedHub } as never)).toBe(true);
    expect(amuletDue({ worlds: bloomedHub, amulet: true } as never)).toBe(false);
    expect(hasAmulet({ amulet: true })).toBe(true);
  });
  it('lights a stone of the summer always, another season only where the world is made for it', () => {
    expect(stoneLit('forest', 'summer')).toBe(true);
    for (const [w, list] of Object.entries(READY)) for (const s of list) expect(stoneLit(w, s)).toBe(true);
    expect(stoneLit('sky', 'spring')).toBe(READY.sky?.includes('spring') ?? false);
    expect(medallionLit()).toContain('summer');
    expect(medallionLit()).toContain('winter');   // the first world's winter
  });
  it('a chosen season is taken by the next entry of that world only, the hub never takes one', () => {
    const save = { amulet: true as const, season: undefined };
    expect(chooseSeason({}, 'fairy', 'winter')).toBe(false);                 // no amulet
    expect(chooseSeason(save, 'hub', 'summer')).toBe(false);
    // a dark stone: a season some world is not made for yet (a world made for all of them has none)
    const [dw, ds] = Object.entries(READY).flatMap(([w, list]) => SEASONS.filter((x) => x !== 'summer' && !list.includes(x)).map((x) => [w, x] as const))[0];
    expect(chooseSeason(save, dw, ds)).toBe(false);
    expect(chooseSeason(save, 'fairy', 'summer')).toBe(true);
    expect(chosenFor('fairy')).toBe('summer');
    expect(chosenFor(dw)).toBe(null);
    const winter = new Date(2026, 11, 20);
    expect(placeSeason('fairy', save, winter)).toBe('winter');
    expect(placeSeason('fairy', save, winter, chosenFor('fairy'))).toBe('summer');
    expect(placeSeason('forest', save, winter, 'winter')).toBe(READY.forest?.includes('winter') ? 'winter' : 'summer');
  });
});
