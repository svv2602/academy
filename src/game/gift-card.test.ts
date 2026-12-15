// @vitest-environment happy-dom
/**
 * The card of a gift of a task (PLAY-65, ./gift-card.ts): owed only while the glade is open to her; it comes on a calm
 * screen, three gifts of the world she is in; a gift taken is hers, ✕ declines it with nothing taken; a card taken away
 * comes again with the same three; nothing at all under the walkthrough's hold. Every gift has its sign and its words.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../core/voice', async (orig) => ({ ...(await orig<typeof import('../core/voice')>()), speaking: () => false }));
import { defaultSave, defaultWorld, type Save } from '../core/save';
import { holdCards, withdrawCard } from '../ui/choice-card';
import { lang, setLang, t } from '../ui/strings';
import { PLANTS } from './build/plants';
import type { Game } from './context';
import { DOMINO_MAX, DOMINO_START, GIFTS, KIT_KINDS, OFFER, kitOf, giftId, isSeed, type Gift } from './gifts';
import { offers } from './offers';
import { GIFT_CARD, GIFT_WAIT_S, SEASON_CARD, giftIcon, giftKey, giftText, giftsState, installGifts } from './gift-card';

const ALL: Gift[] = [...Object.values(GIFTS).flat().map((part) => ({ part })), ...PLANTS.map((seed) => ({ seed }))];

describe('each gift has its sign and its words', () => {
  it('a sign of its own shape or plant, never the stand-in; words in both languages', () => {
    const was = lang;
    for (const x of ALL) {
      expect(giftIcon(x), giftId(x)).not.toBe('🎁');
      for (const l of ['uk'] as const) { setLang(l); expect(t(giftKey(x)), `${l} ${giftId(x)}`).toMatch(/^\S.+\S$/); }
    }
    setLang('uk');
    expect(new Set(ALL.map((x) => t(giftKey(x)))).size, 'two gifts with the same words').toBe(ALL.length);
    setLang(was);
  });
  it('a wall of a world says it is a kit of four on its button; the rest say their words only', () => {
    const was = lang;
    for (const l of ['uk'] as const) {
      setLang(l);
      for (const x of ALL) {
        const kit = !isSeed(x) && KIT_KINDS.includes(x.part);
        expect(giftText(x), `${l} ${giftId(x)}`).toBe(kit ? `${t(giftKey(x))} ×4` : t(giftKey(x)));
      }
    }
    setLang('uk');
    expect(giftText({ part: 'wall_petal' })).toBe('Світло-рожева стіна ×4');
    expect(giftText({ part: 'wall_window_petal' })).toBe('Світло-рожеве вікно');
    setLang(was);
  });
});

describe('the card (installGifts)', () => {
  beforeEach(() => { document.body.innerHTML = ''; giftsState.held = false; giftsState.wait = null; giftsState.pretend = null; giftsState.day = '2026-12-07'; holdCards('other', false); });
  afterEach(() => { document.body.innerHTML = ''; });

  // the dominoes all given (their own tests below): the cards of the worlds as before
  const ALL_DOMINOES = { domino: DOMINO_MAX };
  function game(world = 'forest', played = true, dominoes: 'all' | 'none' = 'all') {
    const save: Save = defaultSave();
    if (played) save.worlds.fairy = { ...defaultWorld(), final: true };
    if (dominoes === 'all') save.parts = { ...ALL_DOMINOES };
    const ws = (save.worlds[world] ??= defaultWorld());
    const g = { worldId: world, save, ws, busy: false, paused: false, started: () => true, persist: vi.fn() };
    const gifts = installGifts(g as unknown as Game);
    const tick = (s = 1, canMove = true) => { for (let i = 0; i < s; i++) gifts.update(1, canMove); };
    const card = () => document.getElementById(GIFT_CARD.id);
    const buttons = () => [...document.querySelectorAll<HTMLElement>(`#${GIFT_CARD.id} button[data-gift]`)];
    const settle = () => new Promise<void>((r) => { setTimeout(r, 0); });
    return { g, save, gifts, tick, card, buttons, settle };
  }

  it('an earned gift is no offer of the guard: inside the window it still comes - and takes the window', () => {
    const h = game('forest');
    offers.on = true; offers.reset(); offers.read({ save: () => h.save, busy: () => false });
    offers.took('card');
    expect(offers.may('card')).toBe(false);
    expect(h.gifts.owe()).toBe(true);
    h.tick(Math.ceil(GIFT_WAIT_S));
    expect(h.buttons().length).toBe(OFFER);
    expect(offers.state().taken).toEqual(['card', 'gift']);
    offers.on = true; offers.reset();
  });

  it('none owed - no card; owed - after a calm while the card of three gifts of the world she is in', () => {
    const h = game();
    h.tick(10);
    expect(h.card()).toBeNull();
    expect(h.gifts.owe()).toBe(true);
    expect(h.save.giftsDue).toBe(1);
    h.tick(Math.ceil(GIFT_WAIT_S) - 1);
    expect(h.card()).toBeNull();
    h.tick();
    expect(h.buttons().length).toBe(OFFER);
    for (const b of h.buttons()) if (!b.dataset.gift!.startsWith('seed_')) expect(GIFTS.forest).toContain(b.dataset.gift);
  });

  it('a gift taken is hers and the card is paid; the next owed comes later', async () => {
    const h = game();
    h.gifts.owe(); h.gifts.owe();
    h.tick(2);
    const b = h.buttons()[0], id = b.dataset.gift!;
    b.click(); await h.settle();
    expect(h.card()?.closest('#trade:not(.hidden)') ?? null).toBeNull();
    expect(h.save.giftsDue).toBe(1);
    if (id.startsWith('seed_')) expect(h.save.seeds).toEqual({ [id.slice(5)]: 1 });
    else expect(h.save.parts).toEqual({ ...ALL_DOMINOES, [id]: kitOf(id) });
    expect(h.gifts.state().taken).toEqual([id]);
    expect(h.g.persist).toHaveBeenCalled();
    h.tick(2);
    expect(h.buttons().length).toBe(OFFER);
  });

  it('✕ declines this gift: nothing given, nothing taken, the card paid', async () => {
    const h = game('sky');
    h.save.parts = { wall_gold: 2 };
    h.gifts.owe();
    h.tick(2);
    document.getElementById(GIFT_CARD.closeId)!.click(); await h.settle();
    expect(h.save.parts).toEqual({ wall_gold: 2 });
    expect(h.save).not.toHaveProperty('seeds');
    expect(h.save).not.toHaveProperty('giftsDue');
    expect(h.gifts.state().declined).toBe(1);
    h.tick(10);
    expect(h.buttons().length).toBe(0);
  });

  it('taken away with nothing picked: the same three at the next calm moment; in another world - three of that one', async () => {
    const h = game('sea');
    h.gifts.owe();
    h.tick(2);
    const first = h.buttons().map((b) => b.dataset.gift);
    withdrawCard(GIFT_CARD.id); await h.settle();
    expect(h.gifts.state().withdrawn).toBe(1);
    expect(h.save.giftsDue).toBe(1);
    h.tick(2);
    expect(h.buttons().map((b) => b.dataset.gift)).toEqual(first);
    withdrawCard(GIFT_CARD.id); await h.settle();
    h.g.worldId = 'hub';                                         // she went to the hub before the card came again
    h.tick(2);
    expect(h.buttons().every((b) => b.dataset.gift!.startsWith('seed_'))).toBe(true);
  });

  it('the screen not hers (she cannot move) - no card; one up goes when it stops being hers', async () => {
    const h = game();
    h.gifts.owe();
    h.tick(10, false);
    expect(h.card()).toBeNull();
    h.tick(2);
    expect(h.card()).not.toBeNull();
    h.tick(1, false); await h.settle();
    expect(h.buttons().length).toBe(0);
    expect(h.gifts.state().withdrawn).toBe(1);
  });

  it('owed only while the glade is open to her: the first world not played - none, and no field', () => {
    const early = game('fairy', false);
    expect(early.gifts.owe()).toBe(false);
    early.tick(10); expect(early.card()).toBeNull(); expect(early.save).not.toHaveProperty('giftsDue');
  });

  it('under the walkthrough\'s hold no card comes, owed or not', () => {
    giftsState.held = true;
    const h = game();
    h.gifts.owe();
    h.tick(10);
    expect(h.card()).toBeNull();
    giftsState.held = false;
    h.tick(2);
    expect(h.card()).not.toBeNull();
  });

  it('the walkthrough\'s pretend: the next card shows the gifts named (the longest words), taken as any other', async () => {
    const h = game('fairy');
    giftsState.pretend = ['wall_window_petal', 'part_unknown', 'seed_sunflower'];
    h.gifts.owe();
    h.tick(2);
    expect(h.buttons().map((b) => b.dataset.gift)).toEqual(['wall_window_petal', 'part_unknown', 'seed_sunflower']);
    h.buttons()[2].click(); await h.settle();
    expect(h.save.seeds).toEqual({ sunflower: 1 });
    giftsState.pretend = null;
  });
  it('a kit taken from the card: four sections of the wall in the save, «×4» on its button', async () => {
    const h = game('fairy');
    giftsState.pretend = ['wall_lilac', 'wall_window_lilac', 'seed_carrot'];
    h.gifts.owe();
    h.tick(2);
    expect(h.buttons()[0].textContent).toContain('×4');
    expect(h.buttons()[1].textContent).not.toContain('×');
    h.buttons()[0].click(); await h.settle();
    expect(h.save.parts).toEqual({ ...ALL_DOMINOES, wall_lilac: 4 });
    giftsState.pretend = null;
  });

  it('a card owed from a world (an order of the glade: the first world\'s) offers its pieces where she is; the next one the place\'s seeds', async () => {
    const h = game('glade');
    h.gifts.owe('fairy');
    expect(h.gifts.state().from).toBe('fairy');
    h.tick(2);
    const ids = h.buttons().map((b) => b.dataset.gift!);
    expect(ids.length).toBe(OFFER);
    expect(ids.every((id) => GIFTS.fairy.includes(id) || id.startsWith('seed_'))).toBe(true);
    expect(ids.some((id) => GIFTS.fairy.includes(id))).toBe(true);
    h.buttons()[0].click(); await h.settle();
    expect(h.gifts.state().from).toBeNull();
    h.gifts.owe();
    h.tick(2);
    expect(h.buttons().every((b) => b.dataset.gift!.startsWith('seed_'))).toBe(true);
  });

  it('a resident\'s game played again: once a day a world, a card of its pieces; the day in the world\'s state; the hub and the shut glade none', async () => {
    const h = game('sea');
    expect(h.gifts.oweWorld()).toBe(true);
    expect(h.save.worlds.sea).toMatchObject({ giftDay: '2026-12-07' });
    expect([h.save.giftsDue, h.gifts.state().from]).toEqual([1, 'sea']);
    expect(h.gifts.oweWorld()).toBe(false);                               // once a day
    expect(h.save.giftsDue).toBe(1);
    h.tick(2);
    const ids = h.buttons().map((b) => b.dataset.gift!);
    expect(ids.some((id) => GIFTS.sea.includes(id))).toBe(true);
    expect(ids.every((id) => GIFTS.sea.includes(id) || id.startsWith('seed_'))).toBe(true);
    h.buttons()[0].click(); await h.settle();
    giftsState.day = '2026-12-08';                                       // the next day: again
    expect(h.gifts.oweWorld()).toBe(true);
    document.body.innerHTML = '';
    expect(game('hub').gifts.oweWorld()).toBe(false);                    // the hub has no pieces of its own
    document.body.innerHTML = '';
    const early = game('forest', false);
    expect(early.gifts.oweWorld()).toBe(false);
    expect(early.save.worlds.forest).not.toHaveProperty('giftDay');
  });

  it('the seeds of the hub: three plants', () => {
    const h = game('hub');
    h.gifts.owe();
    h.tick(2);
    const ids = h.buttons().map((b) => b.dataset.gift!);
    expect(ids.length).toBe(OFFER);
    expect(ids.every((id) => id.startsWith('seed_'))).toBe(true);
    expect(ALL.filter(isSeed).map(giftId)).toEqual(expect.arrayContaining(ids));
  });

  it('the first set of dominoes: given as soon as the glade is open, once, with no card of its own', () => {
    const shut = game('forest', false, 'none');
    expect(shut.save.parts?.domino).toBeUndefined();
    const h = game('glade', true, 'none');
    expect(h.save.parts?.domino).toBe(DOMINO_START);
    expect(h.g.persist).toHaveBeenCalled();
    h.tick(5);
    expect(document.querySelector(`#${SEASON_CARD.id}`)).toBeNull();
    installGifts(h.g as unknown as Game);
    expect(h.save.parts?.domino).toBe(DOMINO_START);
  });
});
