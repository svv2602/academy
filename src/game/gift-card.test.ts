// @vitest-environment happy-dom
/**
 * The card of a gift of a task (PLAY-65, ./gift-card.ts): owed only while the glade is open to her; it comes on a calm
 * screen, three gifts of the world she is in; a gift taken is hers, ✕ declines it with nothing taken; a card taken away
 * comes again after a long quiet, with other three; nothing at all under the walkthrough's hold. Every gift has its sign and its words.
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
import { GIFT_AGAIN_S, GIFT_CARD, GIFT_WAIT_S, SEASON_CARD, SET_CARD, SET_PATIENCE_S, giftIcon, giftKey, giftText, giftsState, installGifts } from './gift-card';
import { bindSeasonWear, giveWear, hasWear, seasonWear, wearPlaceSeason, wearSeason } from './wardrobe';
import { PROLOGUE_HOME, PROLOGUE_ID, PROLOGUE_WORLD } from './prologue';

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

  it('none breaks into a deed of the world; the gift waits, through another world and a reload', async () => {
    const h = game('forest');
    let on = true;
    (h.g as unknown as Game).deed = { world: 'forest', on: () => on };
    h.gifts.owe();
    h.tick(60);
    expect(h.card()).toBeNull();
    expect(h.save.giftsDue).toBe(1);
    // she leaves for another world with the deed not done: its flag is that world's, not this one's
    h.g.worldId = 'sea'; h.save.worlds.sea ??= defaultWorld();
    h.tick(Math.ceil(GIFT_WAIT_S) + 1);
    expect(h.buttons().length).toBe(OFFER);
    // and after a reload the gift is still owed
    document.body.innerHTML = '';
    const again = installGifts({ ...h.g, deed: undefined } as unknown as Game);
    for (let i = 0; i < 3; i++) again.update(1, true);
    expect(h.buttons().length).toBe(OFFER);
    on = false;
  });

  it('on the road to what has just opened it waits, owed as it was; there - it comes; one up goes', async () => {
    const h = game('forest');
    let road = true;
    offers.on = true; offers.reset(); offers.read({ save: () => h.save, busy: () => false, road: () => road });
    h.gifts.owe();
    h.tick(60);
    expect(h.card()).toBeNull();
    expect(h.save.giftsDue).toBe(1);
    road = false;
    h.tick(Math.ceil(GIFT_WAIT_S));
    expect(h.buttons().length).toBe(OFFER);
    road = true; h.tick(); await h.settle();
    expect(h.gifts.state()).toMatchObject({ open: false, withdrawn: 1, due: 1 });
    offers.reset(); offers.read({ save: () => h.save, busy: () => false });
  });

  it('a card taken away comes back only after a long quiet', async () => {
    const h = game('forest');
    let on = false;
    (h.g as unknown as Game).deed = { world: 'forest', on: () => on };
    h.gifts.owe();
    h.tick(Math.ceil(GIFT_WAIT_S));
    expect(h.buttons().length).toBe(OFFER);
    on = true; h.tick(); await h.settle();          // a deed begins: the card goes
    expect(h.gifts.state()).toMatchObject({ open: false, withdrawn: 1 });
    on = false;
    h.tick(GIFT_AGAIN_S - 1);
    expect(h.gifts.state().open).toBe(false);
    h.tick();
    expect(h.gifts.state().open).toBe(true);
  });

  it('a gift taken is hers and the card is paid; the next owed comes later', async () => {
    const h = game();
    h.gifts.owe(); h.gifts.owe();
    h.tick(2);
    const three = h.buttons().map((x) => x.dataset.gift);
    const b = h.buttons()[0], id = b.dataset.gift!;
    b.click(); await h.settle();
    expect(h.card()?.closest('#trade:not(.hidden)') ?? null).toBeNull();
    expect(h.save.giftsDue).toBe(1);
    if (id.startsWith('seed_')) expect(h.save.seeds).toEqual({ [id.slice(5)]: 1 });
    else expect(h.save.parts).toEqual({ ...ALL_DOMINOES, [id]: kitOf(id) });
    expect(h.gifts.state().taken).toEqual([id]);
    expect(h.g.persist).toHaveBeenCalled();
    h.tick(GIFT_AGAIN_S - 2);                                    // not the next breath (the audit of 2026-12-23: 1.4 s)
    expect(h.buttons().length).toBe(0);
    h.tick(4);
    expect(h.buttons().length).toBe(OFFER);
    expect(h.buttons().map((x) => x.dataset.gift).sort()).not.toEqual(three.sort());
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

  it('taken away with nothing picked: a card again after a long quiet, not the same three; in another world - three of that one', async () => {
    const h = game('sea');
    h.gifts.owe();
    h.tick(2);
    const first = h.buttons().map((b) => b.dataset.gift);
    withdrawCard(GIFT_CARD.id); await h.settle();
    expect(h.gifts.state().withdrawn).toBe(1);
    expect(h.save.giftsDue).toBe(1);
    h.tick(GIFT_AGAIN_S);
    expect(h.buttons().length).toBe(OFFER);
    expect(h.buttons().map((b) => b.dataset.gift).sort()).not.toEqual(first.sort());
    withdrawCard(GIFT_CARD.id); await h.settle();
    h.g.worldId = 'hub';                                         // she went to the hub before the card came again
    h.tick(GIFT_AGAIN_S);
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

describe('her parents\' first set (the customer 2026-12-11: «да, зима и осень сейчас, первый набор от родителей»)', () => {
  beforeEach(() => { document.body.innerHTML = ''; giftsState.held = false; giftsState.wait = null; giftsState.setLet = true; giftsState.day = '2026-12-07'; holdCards('other', false); });
  afterEach(() => { document.body.innerHTML = ''; });
  function house(over: { atHome?: boolean; seen?: boolean } = {}) {
    const save: Save = defaultSave();
    save.worlds.fairy = { ...defaultWorld(), final: true, flags: { ...(over.atHome ? { [PROLOGUE_HOME]: true } : {}), ...(over.seen ? { [PROLOGUE_ID]: true } : {}) } };
    save.parts = { domino: DOMINO_MAX };
    const put = vi.fn(async (_: readonly string[]) => true);
    bindSeasonWear(save, put);
    const g = { worldId: 'fairy', save, ws: save.worlds[PROLOGUE_WORLD], busy: false, paused: false, started: () => true, persist: vi.fn() };
    const gifts = installGifts(g as unknown as Game);
    const tick = (s = 1, canMove = true) => { for (let i = 0; i < s; i++) gifts.update(1, canMove); };
    const card = () => document.getElementById(SET_CARD.id);
    return { g, save, gifts, tick, card, put };
  }
  const caption = () => document.querySelector(`#${SET_CARD.id}`)?.textContent ?? '';

  it('winter: at the first calm moment the hat, the scarf and the boots are hers and on her, with one card of them', async () => {
    await wearPlaceSeason('winter');
    const h = house({ seen: true });
    expect(h.card()).toBeNull();
    h.tick(Math.ceil(GIFT_WAIT_S) + 1);
    expect(['season-hat', 'season-scarf', 'season-boots'].every((id) => hasWear(h.save, id))).toBe(true);
    expect(h.g.persist).toHaveBeenCalled();
    expect(h.put).toHaveBeenLastCalledWith(['hat', 'scarf', 'boots']);
    expect(h.card()).not.toBeNull();
    expect(caption()).toContain(t('shop_parents_get'));
    expect(document.querySelectorAll(`#${SET_CARD.id} img`).length).toBe(3);
    expect(h.gifts.state().set).toEqual(['season-hat', 'season-scarf', 'season-boots']);
  });

  it('autumn: the rubber boots, her father\'s gift; nothing in spring or in summer or with no season told', async () => {
    await wearPlaceSeason('autumn');
    const h = house({ seen: true });
    h.tick(Math.ceil(GIFT_WAIT_S) + 1);
    expect(hasWear(h.save, 'season-wellies')).toBe(true);
    expect(caption()).toContain(t('shop_dad_get'));
    for (const season of ['spring', 'summer', null] as const) {
      await wearPlaceSeason(season);
      const q = house({ seen: true });
      q.tick(40);
      expect(q.save.wardrobe?.owned ?? [], String(season)).toEqual([]);
    }
  });

  it('a new game gives nothing until its prologue is told: not at home, not in its middle', async () => {
    await wearPlaceSeason('winter');
    const h = house({ atHome: true });
    h.tick(SET_PATIENCE_S * 2);
    expect(h.save.wardrobe?.owned ?? []).toEqual([]);
    expect(h.card()).toBeNull();
    h.save.worlds.fairy!.flags = { ...h.save.worlds.fairy!.flags, [PROLOGUE_ID]: true };
    h.tick(Math.ceil(GIFT_WAIT_S) + 1);
    expect(hasWear(h.save, 'season-hat')).toBe(true);
  });

  it('given once: a second entry, a reload or a season passed gives nothing and no card', async () => {
    await wearPlaceSeason('winter');
    const h = house({ seen: true });
    h.tick(Math.ceil(GIFT_WAIT_S) + 1);
    document.getElementById(SET_CARD.id)?.querySelector<HTMLElement>('button[data-gift]')?.click();
    await new Promise<void>((r) => { setTimeout(r, 0); });
    expect(h.gifts.state().set).toEqual([]);
    const owned = [...h.save.wardrobe!.owned!];
    const again = installGifts({ ...h.g, persist: vi.fn() } as unknown as Game);
    for (let i = 0; i < 40; i++) again.update(1, true);
    expect(h.save.wardrobe!.owned).toEqual(owned);
    expect(document.getElementById(SET_CARD.id)).toBeNull();
  });

  it('a screen that is never calm: the things are put on after SET_PATIENCE_S all the same, the card at the next calm one', async () => {
    await wearPlaceSeason('winter');
    const h = house({ seen: true });
    h.tick(SET_PATIENCE_S - 2, false);
    expect(hasWear(h.save, 'season-hat')).toBe(false);
    h.tick(3, false);
    expect(hasWear(h.save, 'season-hat')).toBe(true);
    expect(h.put).toHaveBeenLastCalledWith(['hat', 'scarf', 'boots']);
    expect(h.card()).toBeNull();
    h.tick(Math.ceil(GIFT_WAIT_S) + 1);
    expect(h.card()).not.toBeNull();
  });

  it('a story, a task or a screen in front of her: she is not dressed in its middle, however long', async () => {
    await wearPlaceSeason('winter');
    for (const front of ['busy', 'paused'] as const) {
      const h = house({ seen: true });
      h.g[front] = true;
      h.tick(SET_PATIENCE_S * 3, false);
      expect(h.save.wardrobe?.owned ?? [], front).toEqual([]);
      h.g[front] = false;
      h.tick(Math.ceil(GIFT_WAIT_S) + 1);
      expect(hasWear(h.save, 'season-hat'), front).toBe(true);
      document.body.innerHTML = '';
    }
  });

  it('held under the walkthrough (setLet false) it is neither given nor shown', async () => {
    await wearPlaceSeason('winter');
    giftsState.setLet = false;
    const h = house({ seen: true });
    h.tick(SET_PATIENCE_S * 2);
    expect(h.save.wardrobe?.owned ?? []).toEqual([]);
  });

  it('old saves: a raincoat or boots she has already - the boots still come, nothing is given twice; the hat she took off stays off', async () => {
    await wearPlaceSeason('autumn');
    const rain = house({ seen: true }); giveWear(rain.save, 'season-raincoat');
    rain.tick(Math.ceil(GIFT_WAIT_S) + 1);
    expect(['season-raincoat', 'season-wellies'].every((id) => hasWear(rain.save, id))).toBe(true);
    document.body.innerHTML = '';
    await wearPlaceSeason('winter');
    const off = house({ seen: true }); giveWear(off.save, 'season-hat'); wearSeason(off.save, 'season-hat', false);
    off.tick(Math.ceil(GIFT_WAIT_S) + 1);
    expect(hasWear(off.save, 'season-scarf') && hasWear(off.save, 'season-boots')).toBe(true);
    expect(off.save.wardrobe?.off).toEqual(['season-hat']);
    for (let i = 0; i < 3; i++) { const again = installGifts({ ...off.g } as unknown as Game); again.update(1, true); again.update(30, true); }
    expect(seasonWear(off.save, 'winter')).toEqual(['season-scarf', 'season-boots']);
  });
});
