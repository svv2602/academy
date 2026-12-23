/**
 * The gifts of tasks (PLAY-65, ./gifts.ts): who gives which piece, the three of a card, the seed of an empty bed, the
 * stock that only grows and the seeds in her hands, the cards owed.
 */
import { createRng } from '../core/rng';
import { describe, expect, it } from 'vitest';
import { defaultSave, defaultWorld, type Save } from '../core/save';
import { mulberry32 } from '../core/util';
import { PLAIN_KINDS, PLOT_KINDS, REWARD_SHAPES, WORLD_FORMS, shapeOf } from './build/pieces';
import { GARDEN_PLANTS, WORLD_PLANT } from './build/plants';
import { emptyGrid, put, writeBuild } from './build/grid';
import { DOMINO_CARD, DOMINO_MAX, DOMINO_START, payDominoStart, YARD, YARD_WITH, GIFTS, GIFTS_DUE_MAX, KIT, KIT_KINDS, OFFER, kitOf, emptyBeds, give, giftId, giftOf, giftsOpen, markWorldGift, worldGiftDue, giveSeed, isSeed, offerOf, owe, paid, partsOf, seedsOf, takeSeed } from './gifts';
import { DECOR_SHAPES, WORLD_DECOR, YARD_SHAPES } from './build/yard';
import { FOREST_INFO } from '../worlds/forest/meta';
import { SEA_INFO } from '../worlds/sea/meta';
import { SWEET_INFO } from '../worlds/sweet/meta';
import { SKY_INFO } from '../worlds/sky/meta';

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
/** A save with the place holding `beds` bed cells, the first `planted` of them planted. */
function withBeds(beds: number, planted = 0, s: Save = defaultSave()): Save {
  const g = emptyGrid(8, 8, 3);
  for (let i = 0; i < beds; i++) put(g, i, 0, 'bed');
  put(g, 0, 5, 'wall');
  s.worlds.glade = { ...defaultWorld(), build: writeBuild(g), beds: Object.fromEntries(Array.from({ length: planted }, (_, i) => [`${i},0`, { plant: 'carrot', steps: 0, day: '2026-12-06' }])) } as Save['worlds'][string];
  return s;
}

describe('who gives which piece', () => {
  const kinds = Object.values(GIFTS).flat();
  it('each kind is drawn by the building, is no plain one, and is given by one world only', () => {
    for (const k of kinds) {
      expect(shapeOf(k), k).not.toBeNull();
      expect([...PLAIN_KINDS, ...PLOT_KINDS], k).not.toContain(k);
    }
    expect(new Set(kinds).size).toBe(kinds.length);
  });
  it('each shape given for tasks only (a bench, a little house) is given by every world, in its colour', () => {
    for (const shape of REWARD_SHAPES) for (const [w, ks] of Object.entries(GIFTS)) expect(ks.filter((k) => shapeOf(k) === shape).length, `${w} ${shape}`).toBe(1);
  });
  it('the worlds giving pieces are worlds of the registry, nine pieces each; the hub and the place give none', () => {
    // the first world by its id: a value import of the registry would bring every world along
    const ids = ['fairy', ...[FOREST_INFO, SEA_INFO, SWEET_INFO, SKY_INFO].map((w) => w.id)];
    for (const [w, ks] of Object.entries(GIFTS)) { expect(ids, w).toContain(w); expect(ks.length, w).toBe(9); }
    expect(Object.keys(GIFTS).sort()).toEqual(['fairy', 'forest', 'sea', 'sky', 'sweet']);
    expect(GIFTS.hub).toBeUndefined();
    expect(GIFTS.glade).toBeUndefined();
  });
  it("a world's own two shapes come before its piece of the stash of decor, the last, given by that world only", () => {
    for (const [w, ks] of Object.entries(GIFTS)) {
      expect(ks.slice(-3, -1), w).toEqual([...WORLD_FORMS[w]]);
      expect(ks.at(-1), w).toBe(WORLD_DECOR[w as keyof typeof WORLD_DECOR]);
    }
    expect(Object.keys(WORLD_FORMS).sort()).toEqual(Object.keys(GIFTS).sort());
    expect(Object.keys(WORLD_DECOR).sort()).toEqual(Object.keys(GIFTS).sort());
    expect(Object.values(WORLD_DECOR).sort()).toEqual([...DECOR_SHAPES].sort());
  });
});

describe('the three of a card', () => {
  it('three different gifts; the pieces of a world only in that world', () => {
    for (const world of Object.keys(GIFTS)) for (const seed of SEEDS) {
      const three = offerOf(defaultSave(), world, mulberry32(seed));
      expect(three.length).toBe(OFFER);
      expect(new Set(three.map(giftId)).size, `${world} #${seed}`).toBe(OFFER);
      for (const x of three) if (!isSeed(x)) expect(GIFTS[world], `${world} #${seed}`).toContain(x.part);
    }
  });
  it('the hub, the place and a world with no pieces give three seeds of different plants', () => {
    for (const world of ['hub', 'glade', 'probe']) for (const seed of SEEDS.slice(0, 10)) {
      const three = offerOf(defaultSave(), world, mulberry32(seed));
      expect(three.every(isSeed), world).toBe(true);
      expect(new Set(three.map(giftId)).size).toBe(OFFER);
      for (const x of three) expect(GARDEN_PLANTS).toContain((x as { seed: string }).seed);
    }
  });
  it('an empty bed and no seed in her hands: a seed among the three, every time', () => {
    const s = withBeds(2, 1);
    expect(emptyBeds(s)).toBe(1);
    for (const seed of SEEDS) expect(offerOf(s, 'forest', mulberry32(seed)).some(isSeed), `#${seed}`).toBe(true);
  });
  it('else a seed one time in three or so, and only in the last place', () => {
    const s = withBeds(2, 2);
    giveSeed(s, 'pumpkin');
    const offers = SEEDS.map((seed) => offerOf(s, 'sea', mulberry32(seed)));
    const some = offers.filter((o) => o.some(isSeed)).length;
    expect(some).toBeGreaterThan(SEEDS.length / 6);
    expect(some).toBeLessThan(SEEDS.length / 2);
    for (const o of offers) expect(o.slice(0, OFFER - 1).some(isSeed)).toBe(false);
  });
  it('the pieces she was given fewest of come first; the seeds she holds fewest of', () => {
    const s = defaultSave();
    s.parts = { wall_lilac: 12, path_lilac: 2, wall_window_lilac: 1, fence_rose: 1, rosearch: 3, belllamp: 2, bridge: 1 };     // none yet: the bench, the little house
    for (const seed of SEEDS) {
      const parts = offerOf(s, 'fairy', mulberry32(seed)).filter((x) => !isSeed(x)).map(giftId);
      expect(parts.slice(0, 2).sort(), `#${seed}`).toEqual(['bench_lilac', 'pethouse_rose']);
      if (parts.length === OFFER) expect(['wall_window_lilac', 'fence_rose', 'bridge'], `#${seed}`).toContain(parts[2]);
    }
    s.seeds = { carrot: 2, pumpkin: 1, sunflower: 1 };
    for (const seed of SEEDS.slice(0, 10)) expect(offerOf(s, 'hub', mulberry32(seed)).map(giftId)).not.toContain('seed_carrot');
  });
  it("the seed of a world's card is its own plant; another world's plant never comes", () => {
    const s = withBeds(2, 1);     // an empty bed, no seed in her hands: a seed every time
    for (const [w, own] of Object.entries(WORLD_PLANT)) for (const seed of SEEDS) {
      const got = offerOf(s, w, mulberry32(seed)).filter(isSeed).map((x) => x.seed);
      expect(got, `${w} #${seed}`).toEqual([own]);
    }
    for (const seed of SEEDS) {
      const plants = offerOf(withBeds(2, 1), 'hub', mulberry32(seed)).map(giftId);
      for (const own of Object.values(WORLD_PLANT)) expect(plants, `hub #${seed}`).not.toContain(`seed_${own}`);
    }
    expect(Object.keys(WORLD_PLANT).sort()).toEqual(Object.keys(GIFTS).sort());
  });
  it('the card after another is not the same three, in every world and place; without one before - as ever', () => {
    for (const world of [...Object.keys(GIFTS), 'hub', 'glade']) for (let seed = 1; seed <= 40; seed++) {
      const s = defaultSave(), rng = createRng(`${world}${seed}`);
      const first = offerOf(s, world, rng).map(giftId), next = offerOf(s, world, rng, new Set(first)).map(giftId);
      expect(new Set(next).size, `${world}: ${next}`).toBe(next.length);
      expect([...next].sort(), `${world} ${seed}`).not.toEqual([...first].sort());
    }
  });

  it('the same save, world and draws give the same three', () => {
    expect(offerOf(withBeds(1), 'sky', mulberry32(7))).toEqual(offerOf(withBeds(1), 'sky', mulberry32(7)));
  });
});

describe('the id of a gift', () => {
  it('a seed and a piece read back from their ids; an id of no plant is a piece', () => {
    for (const x of [{ part: 'fence_rose' }, { seed: 'pumpkin' as const }]) expect(giftOf(giftId(x))).toEqual(x);
    expect(giftOf('seed_cactus')).toEqual({ part: 'seed_cactus' });
  });
});

describe('the stock: what is given only grows; the seeds in her hands', () => {
  it('a piece given is one more of its kind, never fewer; a seed given is one more in her hands', () => {
    const s = defaultSave();
    expect(partsOf(s)).toEqual({});
    give(s, { part: 'fence_rose' }); give(s, { part: 'fence_rose' }); give(s, { part: 'wall_gold' });
    give(s, { seed: 'sunflower' });
    expect(s.parts).toEqual({ fence_rose: 2, wall_gold: KIT });
    expect(seedsOf(s)).toEqual({ sunflower: 1 });
  });
  it('a wall of a world is a kit of four sections a card; its window, its fence and the rest - one', () => {
    expect(KIT).toBe(4);
    expect([...KIT_KINDS].sort()).toEqual(['gingerwall', 'logwall', 'wall_gold', 'wall_leaf', 'wall_lilac', 'wall_petal']);
    for (const k of KIT_KINDS) expect(Object.values(GIFTS).flat(), k).toContain(k);
    for (const k of Object.values(GIFTS).flat()) {
      const s = defaultSave();
      give(s, { part: k }); give(s, { part: k });
      expect(s.parts![k], k).toBe(KIT_KINDS.includes(k) ? 2 * KIT : 2);
      expect(kitOf(k), k).toBe(KIT_KINDS.includes(k) ? KIT : 1);
    }
    for (const k of ['wall_window_lilac', 'wall_window_gold', 'wall', 'wall_rose']) expect(kitOf(k), k).toBe(1);
  });
  it('a kit counts by its cards among the fewest: four sections given are one card, as one window', () => {
    const s = defaultSave();
    s.parts = { wall_lilac: KIT, wall_window_lilac: 1, fence_rose: 2, path_lilac: 2, bench_lilac: 2, pethouse_rose: 2, rosearch: 2, belllamp: 2, bridge: 2 };
    for (const seed of SEEDS) {
      const parts = offerOf(s, 'fairy', mulberry32(seed)).filter((x) => !isSeed(x)).map(giftId);
      expect(parts.slice(0, 2).sort(), `#${seed}`).toEqual(['wall_lilac', 'wall_window_lilac']);
    }
    s.parts.wall_lilac = 3;     // an old save: a section short of a card is a card all the same
    expect(offerOf(s, 'fairy', mulberry32(SEEDS[0])).map(giftId).slice(0, 2).sort()).toEqual(['wall_lilac', 'wall_window_lilac']);
  });
  it("an order's card (the yard's): the yard's piece she has fewest of first, the simple ones first, then the first world's", () => {
    const s = defaultSave();
    for (const [i, k] of YARD_SHAPES.entries()) {
      for (const seed of SEEDS.slice(0, 10)) {
        const three = offerOf(s, YARD, mulberry32(seed));
        expect(three.length).toBe(OFFER);
        expect(giftId(three[0]), `${k} #${seed}`).toBe(k);
        for (const x of three.slice(1)) if (!isSeed(x)) expect(GIFTS[YARD_WITH]).toContain(x.part);
      }
      give(s, { part: k });
      expect(partsOf(s)[k], k).toBe(1);
      expect(i).toBe(YARD_SHAPES.indexOf(k));
    }
    // all eight given once: the first again, as the fewest; a wheelbarrow more - the barrel
    expect(giftId(offerOf(s, YARD, mulberry32(1))[0])).toBe('wheelbarrow');
    give(s, { part: 'wheelbarrow' });
    expect(giftId(offerOf(s, YARD, mulberry32(1))[0])).toBe('waterbarrel');
    // the yard's pieces are no world's, none of them a plain one
    for (const k of YARD_SHAPES) { expect(Object.values(GIFTS).flat()).not.toContain(k); expect(shapeOf(k)).toBe(k); }
  });
  it('planting takes one seed: none - false and nothing changes; the last one leaves no zero behind', () => {
    const s = defaultSave();
    expect(takeSeed(s, 'carrot')).toBe(false);
    expect(s).not.toHaveProperty('seeds');
    giveSeed(s, 'carrot'); giveSeed(s, 'carrot');
    expect(takeSeed(s, 'carrot')).toBe(true);
    expect(s.seeds).toEqual({ carrot: 1 });
    expect(takeSeed(s, 'carrot')).toBe(true);
    expect(s.seeds).toEqual({});
    expect(takeSeed(s, 'carrot')).toBe(false);
  });
});

describe('the empty beds of the place, read only', () => {
  it('a bed cell with nothing planted on it; none without a plot', () => {
    expect(emptyBeds(defaultSave())).toBe(0);
    expect(emptyBeds(withBeds(3))).toBe(3);
    expect(emptyBeds(withBeds(3, 2))).toBe(1);
    expect(emptyBeds(withBeds(3, 3))).toBe(0);
  });
  it('a damaged plot counts no bed and is left as it was (keeping it aside is the place\'s)', () => {
    const s = withBeds(2);
    (s.worlds.glade as unknown as Record<string, unknown>).build = { v: 1, w: 8, cells: 'broken' };
    const before = JSON.stringify(s.worlds.glade);
    expect(emptyBeds(s)).toBe(0);
    expect(JSON.stringify(s.worlds.glade)).toBe(before);
  });
});

describe('the world\'s own card of the day (a resident\'s game played again)', () => {
  it('none given or an earlier day - due; the same day - not; a later day (the clock back) - not; a damaged one - due', () => {
    const ws: Record<string, unknown> = {};
    expect(worldGiftDue(ws, '2026-12-07')).toBe(true);
    markWorldGift(ws, '2026-12-07');
    expect(ws.giftDay).toBe('2026-12-07');
    expect(worldGiftDue(ws, '2026-12-07')).toBe(false);
    expect(worldGiftDue(ws, '2026-12-08')).toBe(true);
    expect(worldGiftDue(ws, '2026-12-06')).toBe(false);
    for (const bad of [7, null, {}]) expect(worldGiftDue({ giftDay: bad }, '2026-12-07')).toBe(true);
  });
});

describe('the cards owed', () => {
  const played = () => { const s = defaultSave(); s.worlds.fairy = { ...defaultWorld(), final: true }; return s; };
  it('owed only while the glade is open to her: the first world played', () => {
    expect(giftsOpen(defaultSave())).toBe(false);
    expect(giftsOpen(played())).toBe(true);
    const shut = defaultSave();
    expect(owe(shut)).toBe(false);
    expect(shut).not.toHaveProperty('giftsDue');
  });
  it('at most GIFTS_DUE_MAX owed; each card answered pays one; none left - no field', () => {
    const s = played();
    for (let i = 0; i < GIFTS_DUE_MAX + 2; i++) owe(s);
    expect(s.giftsDue).toBe(GIFTS_DUE_MAX);
    for (let i = 0; i < GIFTS_DUE_MAX; i++) paid(s);
    expect(s).not.toHaveProperty('giftsDue');
    paid(s);
    expect(s).not.toHaveProperty('giftsDue');
  });
});

describe('the dominoes (./build/domino.ts)', () => {
  it('the first set once the glade is open, never twice; a card gives five; on a world\'s card now and then, never past the most', () => {
    const s = defaultSave();
    expect(payDominoStart(s)).toBe(false);
    s.worlds.fairy = { ...defaultWorld(), final: true };
    expect(payDominoStart(s)).toBe(true);
    expect(s.parts!.domino).toBe(DOMINO_START);
    expect(payDominoStart(s)).toBe(false);
    expect(kitOf('domino')).toBe(DOMINO_CARD);
    const offers = SEEDS.map((seed) => offerOf(s, 'sky', mulberry32(seed)));
    const some = offers.filter((o) => o.some((x) => giftId(x) === 'domino')).length;
    expect(some).toBeGreaterThan(SEEDS.length / 8);
    expect(some).toBeLessThan(SEEDS.length / 2);
    for (const o of offers) { expect(o.length).toBe(OFFER); expect(new Set(o.map(giftId)).size).toBe(OFFER); }
    s.parts!.domino = DOMINO_MAX;
    for (const seed of SEEDS) expect(offerOf(s, 'sky', mulberry32(seed)).map(giftId)).not.toContain('domino');
    // the hub and the place: seeds only
    s.parts!.domino = DOMINO_START;
    for (const seed of SEEDS.slice(0, 10)) expect(offerOf(s, 'hub', mulberry32(seed)).every(isSeed)).toBe(true);
  });
});

