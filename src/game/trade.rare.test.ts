// @vitest-environment happy-dom
/**
 * Three common finds for a rare one (PLAY-41, the customer's word of 2026-12-01: «три обычные → одна редкая» of the same
 * world at the residents; ./trade.ts, src/worlds/<id>/trade.ts): the rule, who trades, what goes and what comes.
 */
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { COLLECT_KINDS, tierOf } from './collections';
import { STASH_MAX, inStash } from './stash';
import { canTrade, giftFull, isRareTrade, todayOffer, trade, tradeProblems, type Offer, type Trades } from './trade';
import { TRADES as FAIRY } from '../worlds/fairy/trade';
import { TRADES as FOREST } from '../worlds/forest/trade';
import { TRADES as SEA } from '../worlds/sea/trade';
import { TRADES as SWEET } from '../worlds/sweet/trade';
import { TRADES as SKY } from '../worlds/sky/trade';
import { FRIENDS as FAIRY_FRIENDS } from '../worlds/fairy/characters';

// the worlds' modules draw the glow of the sparks on a canvas as they load (./fx.ts): not needed for their residents
vi.mock('./fx', () => ({ glowTex: null, Sparks: class {} }));

const WORLDS: Record<string, Trades> = { fairy: FAIRY, forest: FOREST, sea: SEA, sweet: SWEET, sky: SKY };
const DAY = '2026-12-02';
const open = (...ids: string[]): Save => {
  const s = defaultSave();
  s.worlds = Object.fromEntries(ids.map((w) => [w, { quests: {}, final: true, starsTaken: [], flags: {}, pos: null }]));
  return s;
};
const rareOf = (t: Trades) => Object.entries(t).flatMap(([who, os]) => os.filter(isRareTrade).map((o) => ({ who, need: o.need, gives: o.gives.find })));

describe('three common finds for a rare one', () => {
  it('six residents, one or two a world: three of one common find of its own world for a rare one of it', () => {
    expect(Object.fromEntries(Object.entries(WORLDS).map(([w, t]) => [w, rareOf(t)]))).toEqual({
      fairy: [{ who: 'mushking', need: { butterfly: 3 }, gives: 'mushroom' }, { who: 'queen', need: { acorn: 3 }, gives: 'feather' }],
      forest: [{ who: 'kolyuchka', need: { cone: 3 }, gives: 'berry' }],
      sea: [{ who: 'pantsyr', need: { shell: 3 }, gives: 'coral' }],
      sweet: [{ who: 'tyanuchka', need: { lollipop: 3 }, gives: 'marmalade' }],
      sky: [{ who: 'veterok', need: { cloudlet: 3 }, gives: 'balloon' }],
    });
    for (const [w, t] of Object.entries(WORLDS)) {
      expect(tradeProblems(t, w), w).toEqual([]);
      for (const r of rareOf(t)) {
        const [k] = Object.keys(r.need) as (keyof typeof COLLECT_KINDS)[];
        expect([tierOf(k), COLLECT_KINDS[k].world, tierOf(r.gives), COLLECT_KINDS[r.gives].world]).toEqual(['common', w, 'rare', w]);
      }
    }
  });

  it('the rule refuses a trade that is not three common of its own world for a rare one of it', () => {
    const bad = (o: Partial<Offer>) => tradeProblems({ x: [{ id: 'r', need: { butterfly: 3 }, gives: { find: 'mushroom' }, ...o } as Offer] }, 'fairy');
    expect(bad({})).toEqual([]);
    expect(bad({ need: { butterfly: 2 } })).toHaveLength(1);                     // not three
    expect(bad({ need: { butterfly: 2, acorn: 1 } })).toHaveLength(1);           // not of one kind
    expect(bad({ need: { mushroom: 3 }, gives: { find: 'feather' } })).toHaveLength(1);   // rare for rare
    expect(bad({ gives: { find: 'acorn' } })).toHaveLength(1);                   // a common one given
    expect(bad({ gives: { find: 'clover' } })).toHaveLength(1);                  // a special one: never from a resident
    expect(bad({ gives: { find: 'coral' } })).toHaveLength(1);                   // of another world
    expect(bad({ need: { cone: 3 } })).toHaveLength(2);                          // finds of another world (and not marked far)
  });

  it('takes exactly three, gives one rare, no stars and no thing; once a day like any trade', () => {
    const s = open('fairy'), ws = s.worlds.fairy, o = FAIRY.mushking.find(isRareTrade)!;
    s.stash = { butterfly: 5, mushroom: 1 };
    const stars = s.stars, owned = [...s.owned];
    expect(trade(s, ws, 'mushking', o, DAY)).toEqual({ find: 'mushroom' });
    expect(s.stash).toEqual({ butterfly: 2, mushroom: 2 });
    expect([s.stars, s.owned]).toEqual([stars, owned]);
    expect(canTrade(s, ws, 'mushking', o, DAY)).toBe(false);
    expect(todayOffer(s, ws, 'mushking', FAIRY.mushking, DAY)).toBeNull();
  });

  it('too few, or no room for the rare one: nothing is spent', () => {
    const s = open('fairy'), ws = s.worlds.fairy, o = FAIRY.queen.find(isRareTrade)!;
    s.stash = { acorn: 2 };
    expect(trade(s, ws, 'queen', o, DAY)).toBeNull();
    s.stash = { acorn: 9, feather: STASH_MAX };
    expect(giftFull(s, o)).toBe(true);
    expect(canTrade(s, ws, 'queen', o, DAY)).toBe(false);
    expect(trade(s, ws, 'queen', o, DAY)).toBeNull();
    expect([inStash(s, 'acorn'), inStash(s, 'feather'), ws.trade]).toEqual([9, STASH_MAX, undefined]);
  });

  it('a resident whose only ask is the trade offers it every day of its open world, and none of a closed one', () => {
    const s = open('sweet');
    for (const d of ['2026-12-02', '2026-12-03', '2026-12-04']) expect(todayOffer(s, s.worlds.sweet, 'tyanuchka', SWEET.tyanuchka, d)?.id).toBe('rare');
    const closed = open('fairy');
    expect(todayOffer(closed, closed.worlds.fairy, 'veterok', SKY.veterok, DAY)).toBeNull();
  });

  it('the residents who trade are characters of their worlds', async () => {
    const ids: Record<string, string[]> = {
      fairy: FAIRY_FRIENDS.map((f) => f.id),
      forest: (await import('../worlds/forest/index')).FRIENDS.map((f) => f.id),
      sea: (await import('../worlds/sea/index')).FRIENDS.map((f) => f.id),
      sweet: (await import('../worlds/sweet/index')).FRIENDS.map((f) => f.id),
      sky: (await import('../worlds/sky/index')).FRIENDS.map((f) => f.id),
    };
    for (const [w, t] of Object.entries(WORLDS)) for (const r of rareOf(t)) expect(ids[w], `${w}/${r.who}`).toContain(r.who);
  });
});
