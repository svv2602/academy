/**
 * The shop and the fitting room (PLAY-04, PLAY-05): one screen, opened from the book of treasures in the middle of the
 * game (and, later, from the signboard of the first world: `openShop`). Tabs by pictures: the dress, the hair, the
 * wings, the head, the wand, the sparkles. A tap on a thing puts it on at once, free, for as long as the screen is
 * open (trying on); one that is not hers has a single button under it, "buy for N ⭐", or "N ⭐ more" when she has not
 * got the stars yet (soft lilac, no error sound). What she tried on and did not buy comes off when the screen closes.
 * The colours of the dress, the hair and the wings are free for ever (R15). The last tab sells the helpers of a task (the owl
 * and the abacus, src/game/helpers.ts): a tap on one picks it, its button buys one more for her stock (no trying on, no
 * "for ever" - the cat says nothing, a chime and the new count).
 * The tabs of the pets (decision of 2026-11-20): the cat's things, and the fawn's once it is found. A tap tries the thing
 * on the pet as on the heroine.
 *
 * The rules are src/game/shop.ts: this screen spends stars only through `buy`, on the child's tap, and stores the save
 * at once after every choice (`persist`). What is tried on never reaches the save.
 */
import './window.css';
import { scrollCue } from './scroll-cue';
import { coverBubble } from './bubble-cover';
import { sfx, say } from '../core/audio';
import type { Save } from '../core/save';
import { GEAR, type Gear, type GearId } from '../game/gear';
import { cheer, faceCamera } from '../game/hero-acts';
import { LOOKS, applyLook as putOnLook, lookOf } from '../game/looks';
import { CATALOG, PET_ITEMS, PET_WEARERS, STOCK_MAX, SUPPLIES, buy, canBuy, equip, equipPet, has, itemState, petItemState, petOpen, petWorn, priceOf, stock, wearState, type PetWearer, type Slot, type SupplyId } from '../game/shop';
import { iconHtml, setSignText, signHtml } from './icons';
import { SUPPLY_LOOK } from './supplies';
import { t, tf, voiceText, type Key, type SpokenKey } from './strings';
import { DRESS, HAIR } from './ui';
import { DRESSES, HAIRDOS, dressWorld, SEASON_WEAR, SHOES, shownWear, TINTLESS, grantEarned, hasWear, hatBlocked, outfitOf, placeSeasonNow, putSeason, seasonWear, setShoeColor, setWearColor, wear as wearOutfit, wearSeason as putSeasonOn, type SeasonWearId } from '../game/wardrobe';

const $ = (id: string) => document.getElementById(id) as HTMLElement;

/** The free colours of the wings; the first is the one the petals always had (save.ts WING_COLOR). */
export const WING_COLORS = ['#d8f6ff', '#ffd1ec', '#e6d4ff', '#fff3b8', '#c9ffe0'];
const SLOTS: readonly Slot[] = ['head', 'wand', 'wings', 'trail'];
type Tab = 'dress' | 'shoes' | 'hair' | 'season' | Slot | PetWearer | 'helpers';
/** The sign of each kind. */
const TABS: readonly { id: Tab; icon: string }[] = [
  { id: 'dress', icon: '👗' }, { id: 'shoes', icon: '👟' }, { id: 'hair', icon: '💇‍♀️' },
  // the heroine's season wear (src/game/wardrobe.ts SEASON_WEAR)
  { id: 'season', icon: '🧣' }, { id: 'wings', icon: '🪽' },
  { id: 'head', icon: '👑' }, { id: 'wand', icon: '🪄' }, { id: 'trail', icon: '✨' },
  { id: 'cat', icon: '🐱' }, { id: 'fawn', icon: '🦌' }, { id: 'owlet', icon: '🦉' }, { id: 'bulchik', icon: '🐲' }, { id: 'helpers', icon: '🦉' },
];
/**
 * The five bookmarks of the window (the customer 2026-12-15 «макеты нравятся, делай в игре»): the dress with the shoes; the
 * hair and the head; the wings, the wands and the trails; the season wear; the pets and the helpers. Inside a bookmark
 * the kinds are told apart by a small row (`#shopKinds`); `lastKind` remembers the one she had open.
 */
const GROUPS: readonly { id: string; kinds: readonly Tab[]; icon: string; sign: string }[] = [
  { id: 'outfit', kinds: ['dress', 'shoes'], icon: '👗', sign: 'tab-dress' },
  { id: 'head', kinds: ['hair', 'head'], icon: '💇‍♀️', sign: 'tab-hair' },
  { id: 'magic', kinds: ['wings', 'wand', 'trail'], icon: '🪽', sign: 'tab-wings' },
  { id: 'season', kinds: ['season'], icon: '🧣', sign: 'tab-season' },
  { id: 'pets', kinds: ['cat', 'fawn', 'owlet', 'bulchik', 'helpers'], icon: '🐱', sign: 'tab-cat' },
];
/** The picture of each thing on its tile; `none` is the empty slot (no hat, no wand, no wings, no sparkles). */
export const ICON: Record<string, string> = {
  none: '🚫', wreath: '🌸', crown: '👑', wizard_hat: '🧙', earrings_star: '⭐', wand_star: '🪄', wand_crystal: '💎', feather_crown: '🪶', acorn_cap: '🧢', mushroom_hat: '🍄', shell_tiara: '🐚',
  wings_petals: '🧚', wings_butterfly: '🦋', wings_leaf: '🍃', wings_fin: '🐠', wings_caramel: '🍯', wings_cloud: '☁️', trail_sparkle: '✨',
  cat_collar: '📿', cat_bow: '🎀', cat_hat: '🧙', cat_gold_bell: '🔔',
  fawn_wreath: '💐', fawn_ribbon: '🎀', fawn_bell: '🔔', fawn_star_crown: '👑', fawn_leaf_bow: '🍂', owlet_leaf_scarf: '🧣', owlet_berry_beret: '🍓',
  fairy_flower_clip: '🌸', sugar_wreath: '🌼', key_clip: '🗝️', wand_firefly: '💫', wand_seaberry: '🍇', wand_cloudpeach: '🍑', bulchik_coral_necklace: '📿',
  tiara: '👸', wizard_cap: '🎩', wand_flower: '🌼', wand_moon: '🌙', wand_leaf: '🍃',
};
/**
 * The picture over a wardrobe tile (src/game/wardrobe.ts): the patterns drawn by style.css `.wear-<id>` add a sign where
 * a gradient would not read; the pairs are signs.
 */
const WEAR_ICON: Record<string, string> = { shoes: '👟', bow: '🎀', winged: '🪽' };
/** The white of the palette: the shoes as they were made. */
const WHITE = '#ffffff';
/** The price of a tile. */
const priceCap = (price: number) => `${price} ${iconHtml('star')}`;
/** A gift's caption: the small drawn gift and a word, on one line. */
const giftCap = (word: string) => `<span class="gc">${iconHtml('gift')}${word}</span>`;
/** The camera distance while the screen is open: the heroine is seen close up beside the card. */
const CLOSEUP = 3.2;

/** What the screen needs of the game (src/game/start.ts hands it over). */
export interface ShopHooks {
  /** Stores the save (g.persist). */
  persist(): void;
  /** The star counter of the HUD after a purchase. */
  refreshHud(): void;
  /** Paints the dress and the hair of save onto the heroine (heroRig.setLook). */
  applyLook(): void;
  /** The game stands while the screen is open (g.paused). */
  pause(on: boolean): void;
  /** The camera comes close to the heroine, or goes back with null (g.camOverride). */
  closeup(dist: number | null): void;
  /** Shows a thing on a pet (null: none; src/game/petgear.ts wearPetGear). */
  wearPet?(pet: PetWearer, id: string | null): void;
  /** The worlds as the registry knows them (src/worlds/index.ts WORLDS): which finds she found once (PLAY-40). */
}

let opener: ((closet?: boolean) => void) | null = null;
/**
 * Opens the shop screen: the button of the book calls it, and the signboard of the first world will. Does nothing
 * before the game has started its screens (initShop). `closet` - her wardrobe at home (step 1в of the wardrobe,
 * src/worlds/glade/closet.ts): the same screen with only the dress, the shoes and the hair (`CLOSET_TABS`), and
 * no word of the shop.
 */
export function openShop(closet = false): void { opener?.(closet); }
/** The tabs of the wardrobe at home: the dress, the shoes, the hair. */
export const CLOSET_TABS: readonly string[] = ['dress', 'shoes', 'hair'];

let closeupHook: ShopHooks['closeup'] | null = null;
/**
 * The book of treasures shows the heroine close up as the shop does (R58): the same close-up, the same free side of the
 * screen; false brings the camera back. Does nothing before initShop.
 */
export function heroCloseup(on: boolean): void { closeupHook?.(on ? CLOSEUP : null); }

/**
 * Puts what the save holds onto the heroine: each slot's thing if she has it (bought, opened or free), and the colour
 * of her wings. A thing of a later version or one she does not have leaves the slot as it is; the save is not changed.
 */
export function wearSaved(save: Save, gear: Gear): void {
  for (const slot of SLOTS) {
    const id = save.gear[slot];
    if (id === null) gear.set(slot, null);
    else if (id in GEAR && GEAR[id as GearId].slot === slot && has(save, id)) gear.set(slot, id as GearId);
  }
  gear.tint(save.wingColor);
}

/** Puts on each pet the thing the save holds for it (none when it is not hers). */
export function wearSavedPets(save: Save, wearPet: ShopHooks['wearPet']): void {
  for (const pet of PET_WEARERS) wearPet?.(pet, petWorn(save, pet));
}

/** Sets up the screen once, before the first frame; returns its opener (the same as openShop). */
export function initShop(save: Save, gear: Gear, hooks: ShopHooks): (closet?: boolean) => void {
  const root = $('shop'), tabs = $('shopTabs'), kinds = $('shopKinds'), colours = $('shopColours'), title = $('shopTitle'), starsBox = $('shopStars'), items = $('shopItems'), act = $('shopAct'), sayBox = $('shopSay'), sayText = $('shopSayText');
  let tab: Tab = 'dress';
  /** The kind she had open in each bookmark. */
  let lastKind: Record<string, Tab> = {};
  /** Opened as the wardrobe at home (`openShop(true)`): its tabs only. */
  let closet = false;
  /** What she tries on and has not bought, by slot: put back to the save's thing when the screen closes. */
  let trial: Partial<Record<Slot, string>> = {};
  /** A silhouette tapped: its caption is shown under the tiles (nothing is put on). */
  let peek: string | null = null;
  /** The new heroine's dress or hairdo she tries on, not hers (renderHerWear); null - none. */
  let wearTry: string | null = null;
  /** A world's dress not hers yet, tapped (renderHerWear): closed, the act tells which world gives it; null - none. */
  let wearPeek: string | null = null;
  /** The new heroine's season thing she tries on, not hers (renderSeason); null - none. */
  let seasonTry: SeasonWearId | null = null;
  /** The season whose things she shows on the tab of the season wear: the one of the thing tapped last. */
  let seasonShown: 'winter' | 'autumn' = 'winter';
  /** The potion picked on its tab: its button buys one. */
  let potion: SupplyId | null = null;
  /** What each pet tries on and is not bought (undefined: the save's own). */
  let petTrial: Partial<Record<PetWearer, string>> = {};

  const speak = (key: SpokenKey) => {
    sayText.textContent = t(key);
    sayBox.dataset.key = key;   // which line: read by the walkthrough (the shop speaks past the planner of g.speech)
    sayBox.classList.remove('quiet');
    void say(key, voiceText(key), 'story');
  };
  const shown = (slot: Slot) => trial[slot] ?? save.gear[slot];
  const wear = (slot: Slot, id: string | null) => {
    gear.set(slot, id as GearId | null);
    // what she chose herself is the more: a head thing that quarrels with the winter hat takes the hat off her (and back, when it comes off)
    if (slot === 'head') void putSeason(seasonWear(save, placeSeasonNow(), id));
  };
  const button = (cls: string, html: string, on: () => void) => {
    const b = document.createElement('button');
    b.className = cls; b.innerHTML = html;
    b.addEventListener('click', on);
    return b;
  };

  const swatches = (colors: readonly string[], now: string, pick: (c: string) => void) => {
    const box = document.createElement('div');
    box.className = 'swatches';
    for (const c of colors) {
      const b = button(c === now ? 'sel' : '', '', () => { pick(c); cheer(); render(); });
      b.style.background = c; b.dataset.color = c;
      box.appendChild(b);
    }
    return box;
  };

  /**
   * The row of the pairs of shoes she has (src/game/wardrobe.ts): none of it while only the one she always had is hers.
   */
  const renderWardrobe = (ids: readonly string[], now: string) => {
    const mine = ids.filter((id) => hasWear(save, id));
    if (mine.length < 2) return;
    const row = document.createElement('div');
    row.className = 'tiles';
    for (const id of mine) {
      const b = button('tile' + (id === now ? ' sel' : ''), `<span class="ic wear wear-${id}">${WEAR_ICON[id] ? signHtml(`wear-${id}`, WEAR_ICON[id]) : ''}</span>`, () => {
        if (wearOutfit(save, id)) { hooks.applyLook(); hooks.persist(); }
        cheer(); render();
      });
      b.dataset.wear = id;
      row.appendChild(b);
    }
    items.appendChild(row);
  };

  /**
   * Her dresses and hairdos (the lead 2026-12-11): in the shop every one, with its price, "від жителя" or the gift of a
   * world (WORLD_DRESS); at home only hers (none while only her own). A tap on hers puts it on; on another, she tries it on (not
   * saved: `wearTry`) and the act shows its price and "buy". Their pictures: tools/hero/icons.py.
   */
  const herWearPicture = (id: string) => `<img src="${import.meta.env.BASE_URL}models/hero-new/icons/${id}.webp" alt="" draggable="false" style="width:100%;height:100%;object-fit:contain">`;
  const showWear = () => {
    if (!wearTry) { hooks.applyLook(); return; }
    // the look as if she wore it: the save's wardrobe for one call, then back as it was
    const kept = save.wardrobe, key = wearTry.startsWith('cut-') ? 'cut' : 'hairdo';
    const { [key === 'cut' ? 'cutColor' : 'hairColor']: _, ...rest } = kept ?? { v: 1 };   // it comes in its own colour
    save.wardrobe = { ...rest, v: 1, [key]: wearTry, owned: [...(kept?.owned ?? []), wearTry] };
    hooks.applyLook();
    if (kept) save.wardrobe = kept; else delete save.wardrobe;
  };
  /**
   * A world's dress not hers yet (the lead 2026-12-12): its tile closed - a silhouette, as a thing of the shop not to be
   * had yet - with the world's short name; tapped, the act tells where it waits (the shelf's own words of the book).
   */
  const WORLD_DRESS_WORDS: Readonly<Record<string, readonly [Key, Key]>> = {
    fairy: ['shop_from_fairy', 'shelf_wait_1'], forest: ['shop_from_forest', 'shelf_wait_2'], sea: ['shop_from_sea', 'shelf_wait_3'],
    sweet: ['shop_from_sweet', 'shelf_wait_4'], sky: ['shop_from_sky', 'shelf_wait_5'], all: ['shop_from_all', 'shop_world_all'],
  };
  const renderHerWear = (ids: readonly string[], now: string) => {
    const shown = closet ? ids.filter((id) => hasWear(save, id)) : ids;
    if (shown.length < 2) return;
    const row = document.createElement('div');
    row.className = 'tiles';
    for (const id of shown) {
      const st = wearState(save, id)!;
      const closed = st.kind === 'reward' && st.reward === 'world' ? WORLD_DRESS_WORDS[dressWorld(id) ?? ''] : undefined;
      const cap = closed ? giftCap(t(closed[0])) : st.kind === 'price' ? priceCap(st.price) : st.kind === 'reward' ? giftCap(t('shop_trade')) : '';
      const sel = wearPeek ? wearPeek === id : wearTry ? wearTry === id : id === now;
      const b = button('tile' + (sel ? ' sel' : '') + (closed ? ' shut' : ''), `<span class="wear">${herWearPicture(id)}</span>${cap ? `<span class="cap">${cap}</span>` : ''}`, () => {
        wearPeek = null;
        if (closed) { wearTry = null; wearPeek = id; }
        else if (hasWear(save, id)) { wearTry = null; if (wearOutfit(save, id)) hooks.persist(); }
        else wearTry = id;
        showWear(); cheer(); render();
      });
      b.dataset.herWear = id;
      row.appendChild(b);
    }
    items.appendChild(row);
  };
  const renderWearAct = () => {
    act.innerHTML = '';
    if (wearPeek) { const w = WORLD_DRESS_WORDS[dressWorld(wearPeek) ?? '']; if (w) act.textContent = t(w[1]); return; }
    if (!wearTry) return;
    const id = wearTry, st = wearState(save, id);
    if (st?.kind === 'reward') { act.textContent = t('shop_trade_get'); return; }
    if (st?.kind !== 'price') return;
    const b = button('big small' + (st.short > 0 ? ' short' : ''), '', () => {
      if (!buy(save, id)) speak('shop_more');
      else {
        wearTry = null; wearOutfit(save, id); hooks.applyLook();
        hooks.persist(); hooks.refreshHud(); sfx('chime'); speak('shop_bought');
      }
      render();
    });
    b.id = 'shopBuy'; b.dataset.id = id;
    setSignText(b, st.short > 0 ? tf('shop_short', { n: st.short }) : tf('shop_buy', { n: st.price }));
    act.appendChild(b);
  };

  /**
   * The tab of the new heroine's season wear (the customer 2026-12-11: «цены сезонных вещей - ок»): the winter things,
   * then the autumn ones, each with its price or the gift of her parents. On the tab she shows the things of the season
   * tapped (hers but those taken off, and the one tried on); off the tab, those of the season of her place again
   * (src/game/wardrobe.ts seasonWear). A tap on hers takes it off or puts it back on (`wardrobe.off`); on another, she
   * tries it on and the act shows its price and "buy", or whose gift it is. Their pictures: tools/hero/icons.py.
   */
  const seasonOf = (id: string): 'winter' | 'autumn' => ((SEASON_WEAR.winter as readonly string[]).includes(id) ? 'winter' : 'autumn');
  const showSeason = () => {
    const worn = seasonWear(save, seasonShown, shown('head'));
    void putSeason(seasonTry && seasonOf(seasonTry) === seasonShown ? [...worn, seasonTry] : worn);
  };
  const seasonPicture = (id: string) => `<img src="${import.meta.env.BASE_URL}models/hero-season/icons/${id}.webp" alt="" draggable="false" style="width:100%;height:100%;object-fit:contain">`;
  const renderSeason = () => {
    for (const season of ['winter', 'autumn'] as const) {
      const row = document.createElement('div');
      row.className = 'tiles';
      for (const id of shownWear(save, season)) {
        // the hat she is not seen in under a crown is not «on» either: a tap puts it on and takes the crown off
        const st = wearState(save, id)!, mine = st.kind === 'owned', hatBlock = id === 'season-hat' && hatBlocked(shown('head')),
          on = mine && !(save.wardrobe?.off ?? []).includes(id) && !hatBlock;
        const cap = st.kind === 'price' ? priceCap(st.price) : st.kind === 'reward' ? iconHtml('gift') : '';
        const b = button('tile' + (seasonTry === id || (on && !seasonTry) ? ' sel' : ''), `<span class="wear">${seasonPicture(id)}</span>${cap ? `<span class="cap">${cap}</span>` : ''}`, () => {
          seasonShown = season;
          if (mine) {
            seasonTry = null;
            if (hatBlock) { delete trial.head; if (hatBlocked(save.gear.head)) equip(save, 'head', null); wear('head', save.gear.head); }
            if (putSeasonOn(save, id, !on) || hatBlock) hooks.persist();
          }
          else seasonTry = seasonTry === id ? null : id;
          showSeason(); cheer(); render();
        });
        b.dataset.season = id;
        row.appendChild(b);
      }
      items.appendChild(row);
    }
    act.innerHTML = '';
    if (!seasonTry) return;
    const id = seasonTry, st = wearState(save, id);
    if (st?.kind === 'reward') { act.textContent = t(id === 'season-wellies' ? 'shop_dad_get' : 'shop_parents_get'); return; }
    if (st?.kind !== 'price') return;
    const b = button('big small' + (st.short > 0 ? ' short' : ''), '', () => {
      if (!buy(save, id)) speak('shop_more');
      else {
        seasonTry = null; showSeason();
        hooks.persist(); hooks.refreshHud(); sfx('chime'); speak('shop_bought');
      }
      render();
    });
    b.id = 'shopBuy'; b.dataset.id = id;
    setSignText(b, st.short > 0 ? tf('shop_short', { n: st.short }) : tf('shop_buy', { n: st.price }));
    act.appendChild(b);
  };

  const tapThing = (slot: Slot, id: string | null) => {
    peek = null;
    if (id === null || has(save, id)) {
      // Hers: worn for good at once.
      equip(save, slot, id); delete trial[slot]; wear(slot, id); hooks.persist();
      return;
    }
    const st = itemState(save, id)!;
    if (st.kind === 'silhouette') { peek = id; return; }
    trial[slot] = id; wear(slot, id);
    if (st.kind === 'price' && st.short > 0) speak('shop_more');
  };

  const tapBuy = (slot: Slot, id: string) => {
    if (!buy(save, id)) { speak('shop_more'); return; }
    equip(save, slot, id); delete trial[slot]; wear(slot, id);
    hooks.persist(); hooks.refreshHud();
    sfx('chime'); speak('shop_bought');
  };

  function renderAct(slot: Slot | null) {
    act.innerHTML = '';
    if (!slot) return;
    if (peek) { act.textContent = t('shop_achieve'); return; }
    const id = trial[slot];
    if (!id) return;
    const st = itemState(save, id);
    if (st?.kind === 'reward') { act.textContent = t(st.reward === 'trade' ? 'shop_trade_get' : st.reward === 'niche' ? 'shop_niche' : st.reward === 'fireflies' ? 'shop_fireflies' : 'shop_find'); return; }
    if (st?.kind !== 'price') return;
    const b = button('big small' + (st.short > 0 ? ' short' : ''), '', () => { tapBuy(slot, id); render(); });
    b.id = 'shopBuy'; b.dataset.id = id;
    setSignText(b, st.short > 0 ? tf('shop_short', { n: st.short }) : tf('shop_buy', { n: st.price }));
    act.appendChild(b);
  }

  /** The tab of the helpers of a task (the owl, the abacus; no potion is sold since 2026-12-15): a tile per kind (its price, how many she has); the one picked has its "buy" button. */
  function renderHelpers() {
    const row = document.createElement('div');
    row.className = 'tiles';
    for (const x of SUPPLIES) {
      const n = stock(save, x.id), price = priceOf(save, x.id)!;
      // the price under the picture, how many she has a counter on the corner (2026-12-08: «25 ⭐ · є 2» read as one thing)
      const cap = priceCap(price);
      const have = n > 0 ? `<span class="have" aria-label="${tf('shop_stock', { n })}">×${n}</span>` : '';
      const b = button('tile' + (potion === x.id ? ' sel' : ''), `<span class="ic">${SUPPLY_LOOK[x.id].icon}</span><span class="cap">${cap}</span>${have}`, () => { potion = x.id; render(); });
      b.dataset.id = x.id; b.title = t(`supn_${x.id}` as Key); b.setAttribute('aria-label', t(`supn_${x.id}` as Key));
      b.style.setProperty('--c', SUPPLY_LOOK[x.id].color);
      row.appendChild(b);
    }
    items.appendChild(row);
    act.innerHTML = '';
    if (!potion) return;
    const id = potion, price = priceOf(save, id)!;
    if (stock(save, id) >= STOCK_MAX) { act.textContent = tf('shop_stock', { n: STOCK_MAX }); return; }
    const short = Math.max(0, price - save.stars);
    const b = button('big small' + (short > 0 ? ' short' : ''), '', () => {
      if (!canBuy(save, id) || !buy(save, id)) speak('shop_more');
      else { hooks.persist(); hooks.refreshHud(); sfx('chime'); }
      render();
    });
    b.id = 'shopBuy'; b.dataset.id = id;
    setSignText(b, short > 0 ? tf('shop_short', { n: short }) : tf('shop_buy', { n: price }));
    act.appendChild(b);
  }

  /** The tab of a pet: none and its things; a tap tries one on the pet, the one tried on has its "buy" button. */
  function renderPet(pet: PetWearer) {
    const row = document.createElement('div');
    row.className = 'tiles';
    const shownPet = petTrial[pet] ?? petWorn(save, pet);
    for (const id of [null, ...PET_ITEMS.filter((x) => x.pet === pet).map((x) => x.id)]) {
      const st = id === null ? null : petItemState(save, id)!;
      const cap = !st || st.kind === 'owned' ? '' : st.kind === 'price' ? priceCap(st.price) : giftCap(t('shop_trade'));
      const cls = 'tile' + ((peek === null ? shownPet === id : peek === id) ? ' sel' : '');
      const b = button(cls, `<span class="ic">${signHtml(`item-${id ?? 'none'}`, ICON[id ?? 'none'] ?? '❔')}</span>${cap ? `<span class="cap">${cap}</span>` : ''}`, () => { tapPet(pet, id); render(); });
      b.dataset.id = id ?? 'none';
      row.appendChild(b);
    }
    items.appendChild(row);
    act.innerHTML = '';
    const id = petTrial[pet];
    const st = id ? petItemState(save, id) : undefined;
    if (st?.kind === 'trade') { act.textContent = t('shop_trade_get'); return; }
    if (!id || st?.kind !== 'price') return;
    const b = button('big small' + (st.short > 0 ? ' short' : ''), '', () => { tapBuyPet(pet, id); render(); });
    b.id = 'shopBuy'; b.dataset.id = id;
    setSignText(b, st.short > 0 ? tf('shop_short', { n: st.short }) : tf('shop_buy', { n: st.price }));
    act.appendChild(b);
  }

  const tapPet = (pet: PetWearer, id: string | null) => {
    peek = null;
    if (id === null || save.owned.includes(id)) {
      // Hers: worn for good at once.
      equipPet(save, pet, id); delete petTrial[pet]; hooks.wearPet?.(pet, id); hooks.persist();
      return;
    }
    const st = petItemState(save, id)!;
    petTrial[pet] = id; hooks.wearPet?.(pet, id);
    if (st.kind === 'price' && st.short > 0) speak('shop_more');
  };

  const tapBuyPet = (pet: PetWearer, id: string) => {
    if (!buy(save, id)) { speak('shop_more'); return; }
    equipPet(save, pet, id); delete petTrial[pet]; hooks.wearPet?.(pet, id);
    hooks.persist(); hooks.refreshHud();
    sfx('chime'); speak('shop_bought');
  };

  const isWearer = (id: Tab): id is PetWearer => (PET_WEARERS as readonly string[]).includes(id);
  // The tiles scroll inside the card when they do not fit (style.css #shopItems): a tap on one draws the tab anew, and
  // the list stays where she scrolled it; another tab starts at its top.
  let drawn: Tab | null = null;
  function render() {
    const top = drawn === tab ? items.scrollTop : 0;
    draw();
    fitRows();
    items.scrollTop = top;
    drawn = tab;
    scrollCue(items);
  }
  /**
   * When the tiles do not fit, the window shows whole rows of them (a row is never cut in the middle: the box is as high as
   * a whole number of rows, the rows snap to its top) and the rest scrolls, the fade at its foot telling it goes on.
   */
  function fitRows() {
    items.style.maxHeight = '';
    const tile = items.querySelector<HTMLElement>('.tile');
    if (!tile || items.scrollHeight <= items.clientHeight + 1) return;
    const rowH = tile.offsetHeight + 8, pad = 16;
    const rows = Math.max(1, Math.floor((items.clientHeight - pad + 8) / rowH));
    items.style.maxHeight = `${pad + rows * rowH - 8}px`;
  }
  function draw() {
    tabs.innerHTML = ''; kinds.innerHTML = ''; colours.innerHTML = '';
    const shownKind = (id: Tab) => !(closet && !CLOSET_TABS.includes(id)) && !(isWearer(id) && !petOpen(save, id));   // the wardrobe at home: its kinds only; a pet's once it is found
    const goTo = (id: Tab) => {
      const was = tab;
      tab = id; peek = null; potion = null;
      wearPeek = null;
      if (wearTry) { wearTry = null; showWear(); }
      // the season tab: the things of her place's season, or winter's; off it, her place's again
      if (tab === 'season' && was !== 'season') { seasonTry = null; seasonShown = placeSeasonNow() === 'autumn' ? 'autumn' : 'winter'; showSeason(); }
      else if (was === 'season' && tab !== 'season') { seasonTry = null; void putSeason(); }
      render();
    };
    const mine = GROUPS.find((gr) => gr.kinds.includes(tab))!;
    lastKind[mine.id] = tab;
    for (const gr of GROUPS) {
      const ks = gr.kinds.filter(shownKind);
      if (!ks.length) continue;
      const b = button(gr === mine ? 'sel' : '', signHtml(gr.sign, gr.icon), () => goTo(gr === mine ? tab : (lastKind[gr.id] && ks.includes(lastKind[gr.id]) ? lastKind[gr.id] : ks[0])));
      b.dataset.group = gr.id; b.dataset.kinds = ks.join(' ');
      if (ks.length === 1) b.dataset.tab = ks[0];
      b.setAttribute('aria-label', t(`shop_k_${ks[0]}` as Key));
      tabs.appendChild(b);
    }
    const ks = mine.kinds.filter(shownKind);
    if (ks.length > 1) {
      for (const k of ks) {
        const tb = TABS.find((x) => x.id === k)!;
        const b = button('kind' + (k === tab ? ' sel' : ''), signHtml(`tab-${k}`, tb.icon), () => goTo(k));
        b.dataset.tab = k; b.title = t(`shop_k_${k}` as Key); b.setAttribute('aria-label', t(`shop_k_${k}` as Key));
        kinds.appendChild(b);
      }
    }
    kinds.classList.toggle('hidden', ks.length < 2);
    title.classList.toggle('hidden', ks.length > 3);   // five kinds and a title do not fit a line: the kind lit says it
    title.textContent = t(`shop_k_${tab}` as Key);
    starsBox.textContent = String(save.stars);
    items.innerHTML = '';
    if (tab === 'helpers') { renderHelpers(); return; }
    if (tab === 'season') { renderSeason(); return; }
    if (isWearer(tab)) { renderPet(tab); return; }
    if (tab === 'dress' || tab === 'hair') {
      const key = tab;
      // the colours first, as they always were; the patterns she has under them (scrolled to on a low screen). The new
      // heroine's colours re-paint the dress or the hairdo she wears (src/game/hero-tint.ts), and «↻» gives it back its
      // own; none while one is tried on, none for a dress of its own colours (TINTLESS)
      if (!wearTry && !(key === 'dress' && TINTLESS.includes(outfitOf(save).cut))) {
        const slot = key === 'dress' ? 'cut' : 'hair', now = outfitOf(save)[slot === 'cut' ? 'cutColor' : 'hairColor'];
        const row = swatches(key === 'dress' ? DRESS : HAIR, now ?? '', (c) => { if (setWearColor(save, slot, c)) { hooks.applyLook(); hooks.persist(); } });
        const own = button(now === null ? 'sel own' : 'own', '↻', () => { if (setWearColor(save, slot, null)) { hooks.applyLook(); hooks.persist(); } cheer(); render(); });
        own.dataset.color = 'own';
        row.appendChild(own);
        colours.appendChild(row);
      }
      const now = outfitOf(save);
      if (key === 'dress') renderHerWear(DRESSES, now.cut); else renderHerWear(HAIRDOS, now.hairdo);
      if ((wearTry ?? wearPeek)?.startsWith(key === 'dress' ? 'cut-' : 'hair-')) { renderWearAct(); return; }
      renderAct(null);
      return;
    }
    if (tab === 'shoes') {
      // the pairs she has (src/game/wardrobe.ts), then their colour: any of the dress's; white is the white they were made in
      const now = outfitOf(save);
      renderWardrobe(SHOES, now.shoes);
      colours.appendChild(swatches(DRESS, now.shoeColor ?? WHITE, (c) => { setShoeColor(save, c === WHITE ? null : c); hooks.applyLook(); hooks.persist(); }));
      renderAct(null);
      return;
    }
    const slot = tab;
    const row = document.createElement('div');
    row.className = 'tiles';
    for (const id of [null, ...CATALOG.filter((i) => i.slot === slot).map((i) => i.id)]) {
      const st = id === null ? null : itemState(save, id)!;
      const cap = !st || st.kind === 'owned' ? '' : st.kind === 'price' ? priceCap(st.price) : st.kind === 'reward' ? (st.reward === 'trade' ? giftCap(t('shop_trade')) : iconHtml('gift')) : t('shop_achieve');
      const cls = 'tile' + (shown(slot) === id && peek === null ? ' sel' : '') + (st?.kind === 'silhouette' ? ' sil' : '') + (peek !== null && peek === id ? ' sel' : '');
      const b = button(cls, `<span class="ic">${signHtml(`item-${id ?? 'none'}`, ICON[id ?? 'none'] ?? '❔')}</span>${cap ? `<span class="cap">${cap}</span>` : ''}`, () => { tapThing(slot, id); cheer(); render(); });
      b.dataset.id = id ?? 'none';
      row.appendChild(b);
    }
    items.appendChild(row);
    if (slot === 'wings') colours.appendChild(swatches(WING_COLORS, save.wingColor, (c) => { save.wingColor = c; gear.tint(c); hooks.persist(); }));
    renderAct(slot);
  }

  const open = (atHome = false) => {
    if (!root.classList.contains('hidden')) return;
    trial = {}; petTrial = {}; peek = null; potion = null; wearTry = null; wearPeek = null; seasonTry = null; tab = 'dress'; lastKind = {}; drawn = null; closet = atHome;
    // what her progress earned comes into the wardrobe (src/game/wardrobe.ts, step 1в): its tiles show it now
    if (grantEarned(save).length) hooks.persist();
    sayBox.classList.add('quiet');
    render();
    root.classList.remove('hidden');
    coverBubble('shop', true);   // the cat speaks in the window's own line (#shopSay): the bubble would lie under the card
    fitRows();
    hooks.pause(true); hooks.closeup(CLOSEUP);
    // she turns to the one dressing her while the shop is open, and nods at each choice (src/game/hero-acts.ts, 2026-12-08)
    faceCamera(true);
    if (!closet) speak('shop_hi');
  };
  /** Lets her and the camera go after the screen. */
  const release = () => {
    faceCamera(false);
    hooks.closeup(null); hooks.pause(false);
  };
  const close = () => {
    // What was tried on and not bought comes off: the slot shows the save's thing again.
    for (const slot of Object.keys(trial) as Slot[]) wear(slot, null);
    trial = {}; petTrial = {}; peek = null;
    if (wearTry) { wearTry = null; hooks.applyLook(); }   // a dress or hairdo tried on and not bought comes off
    seasonTry = null; void putSeason();   // the season wear of her place again (the hat too, once the head thing tried on is off)
    wearSaved(save, gear);
    wearSavedPets(save, hooks.wearPet);
    root.classList.add('hidden');
    coverBubble('shop', false);
    release();
  };
  $('shopX').addEventListener('click', close);

  closeupHook = hooks.closeup;
  initLooks(save, gear, hooks);
  wearSaved(save, gear);
  wearSavedPets(save, hooks.wearPet);
  opener = open;
  return open;
}

/**
 * The row of the four looks on the start screen (PLAY-06, src/game/looks.ts): a tap puts the look on the save, on the
 * heroine at once (her colours through applyLook, her things through wearSaved) and stores it. The look she wears is
 * lit, and so are its colours among the start screen's own swatches; a colour changed there unlights the look. After
 * "play" the start screen is gone: every choice is changed on its own in the fitting room (R25).
 */
function initLooks(save: Save, gear: Gear, hooks: ShopHooks): void {
  const row = document.getElementById('looks');
  if (!row) return;
  const swatchRows = [['dress', DRESS], ['hair', HAIR]] as const;
  const mark = () => {
    const now = lookOf(save);
    row.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('sel', b.dataset.look === now));
    for (const [key, colors] of swatchRows) {
      [...$(key).children].forEach((b, i) => b.classList.toggle('sel', colors[i] === save[key]));
    }
  };
  row.innerHTML = '';
  for (const l of LOOKS) {
    const b = document.createElement('button');
    b.dataset.look = l.id;
    // Her portrait in the look (public/looks/<look>.webp, frames of her model by tools/look-portraits.mjs; 2026-12-08), named
    // by its caption (aria-label, title) - no reading needed
    b.innerHTML = `<img src="${import.meta.env.BASE_URL}looks/${l.id}.webp" alt="" draggable="false">`;
    b.setAttribute('aria-label', t(`look_${l.id}` as Key)); b.title = t(`look_${l.id}` as Key);
    b.style.setProperty('--dress', l.dress); b.style.setProperty('--hair', l.hair);
    b.addEventListener('click', () => {
      if (!putOnLook(save, l.id)) return;
      wearSaved(save, gear); hooks.applyLook(); hooks.persist();
      mark(); cheer();
    });
    row.appendChild(b);
  }
  // The start screen's own swatches (src/ui/ui.ts initStart) change a colour first; the look is then lit or not.
  for (const [key] of swatchRows) $(key).addEventListener('click', mark);
  mark();
}
