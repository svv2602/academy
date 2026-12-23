/**
 * The card of a gift of a task (PLAY-65, ./gifts.ts): a task that earned one (a funny word problem solved - the hook
 * `ended` of src/game/context.ts; a harder task solved - src/game/dialogue.ts) owes a card (`owe`); at the next calm
 * screen of hers the cat's card of a choice (src/ui/choice-card.ts) offers three gifts - a piece of the world she is in, or
 * a seed - and she takes one; ✕ declines this one gift, with nothing given and nothing taken. While the glade is not yet
 * open to her (the first world not played), no card is owed and none comes.
 *
 * A card that comes by itself (the lesson of 2026-12-03): only on a calm screen (src/game/say-later.ts calmScreen) with
 * the place of the cards free, no action button and the cat not talking; taken away with nothing picked once the screen
 * is no longer hers (a book, a shop, a task, the action button come or gone) and offered again after a long quiet
 * (GIFT_AGAIN_S), as the next one owed after a card answered. Every card draws its three anew, those of the card before
 * it last (./gifts.ts `offerOf`): never the same three twice in a row. None comes while a deed of the world is going on or
 * she stands in the middle of one (`Game.deed`); the gift owed is in the save and waits.
 *
 * `giftsState` is the walkthrough's lever (window.__game.gifts, ?debug only, src/game/debug.ts): under ?debug the cards are
 * held until the walkthrough lets them go, as the problem of the day; `wait` - the seconds of a calm screen before one;
 * `setLet` - the first set of her parents (below) is given: under ?debug held (false) until a piece of the walkthrough lets it go, so only that piece sees the gift;
 * `pretend` - the gifts the next cards show instead of drawn ones (the longest words measured on the screen: the pieces of
 * a world are drawn in that world only).
 *
 * An order of the building solved on the glade (LEARN-45, ./job-offer.ts) owes a card of the first world's pieces, though
 * the place itself gives seeds only (the lead's decision of 2026-12-06, reversible): `owe(from)` names the world whose
 * pieces the next card offers. Kept for the session only - a reload before the card leaves it to the world she is in.
 * A resident's game played again and solved (src/game/dialogue.ts) owes, once a day a world, a card of that world's
 * pieces (`oweWorld`; the day in the world's own state, ./gifts.ts `worldGiftDue`).
 */
import { iconOf } from './build/icons';
import type { Plant } from './build/plants';
import { ICON } from './build/mode';
import { inTask } from '../core/audio';
import { speaking } from '../core/voice';
import { actionShown, actionsNow, cardsBusy, cardsHeld, chooseOne, withdrawCard } from '../ui/choice-card';
import { isSharedKey, t, tf, type Key } from '../ui/strings';
import type { Game } from './context';
import { calmScreen } from './say-later';
import { offers } from './offers';
import { GIFTS, PLACE, give, kitOf, giftId, giftOf, giftsOpen, isSeed, markWorldGift, offerOf, owe, paid, partsOf, payDominoStart, payReserveGifts, paySeasonGifts, worldGiftDue, type Gift } from './gifts';
import { SEASON_SHAPES } from './build/season-gifts';
import { RESERVE_SHAPES } from './build/reserve-gifts';
import { dayKey } from './playtime';
import { firstSetLeft, giveFirstSet, placeSeasonNow, putSeason, type SeasonWearId } from './wardrobe';
import { prologueAtHome, prologueSeen } from './prologue';

/** The seconds of game time the screen stays calm before the card comes. */
export const GIFT_WAIT_S = 1.5;
/**
 * ...and before a card taken away comes back (the audit of 2026-12-22: the same three gifts came three times in two
 * minutes, in the middle of a search of nuts and of a maze): a long quiet, not the next breath.
 */
export const GIFT_AGAIN_S = 30;
/** The card: its box, who offers, its ✕ (src/ui/choice-card.ts). */
export const GIFT_CARD = { id: 'giftCard', who: '🐱', cls: 'gift-card', closeId: 'giftNo' } as const;

/** The walkthrough's lever; the game never pulls it. */
export const giftsState: { held: boolean; wait: number | null; pretend: string[] | null; day: string | null; setLet: boolean } =
  { held: false, wait: null, pretend: null, day: null, setLet: true };
/** Today as the world's own cards read it: the local date, or the day the walkthrough set. */
export const giftsToday = (now = Date.now()): string => giftsState.day ?? dayKey(new Date(now));

const SEED_ICON: Record<Plant, string> = { carrot: '🥕', pumpkin: '🎃', sunflower: '🌻', strawberry: '🍓', raspberry: '🍒', blueberry: '🫐', watermelon: '🍉', cottoncandy: '🍬', starflower: '🌟' };
/** The sign of a gift on its button: the plant of a seed; the piece's shape as the bar of the building shows it. */
export const giftIcon = (x: Gift): string =>
  isSeed(x) ? SEED_ICON[x.seed] : ICON[x.part] ?? ICON[x.part.slice(0, x.part.lastIndexOf('_'))] ?? '🎁';
/** The words of a gift on its button: `part_<kind>`, `seed_<plant>` (src/ui/strings.ts; not spoken). */
export const giftKey = (x: Gift): Key => (isSeed(x) ? `seed_${x.seed}` : `part_${x.part}`) as Key;
/** The words on a gift's button; a kind with none (a later version's) shows its id; a kit says how many («Бузкова стіна ×4»). */
export const giftText = (x: Gift): string => {
  const k = giftKey(x), name = isSharedKey(k) ? t(k) : giftId(x);
  return !isSeed(x) && kitOf(x.part) > 1 ? tf('gift_kit', { x: name, n: kitOf(x.part) }) : name;
};

export interface GiftsState { set: string[]; due: number; open: boolean; held: boolean; from: string | null; offer: string[]; taken: string[]; declined: number; withdrawn: number; season: string[] }
export interface Gifts {
  update(dt: number, canMove: boolean): void;
  /**
   * A task earned a card (one more owed, while the glade is open to her); false - none owed. `from` - the world whose
   * pieces the next card offers (an order of the glade: the first world's), else those of the world she is in.
   */
  owe(from?: string): boolean;
  /**
   * A resident's game played again and solved (src/game/dialogue.ts): once a day a world that has pieces of its own, a card
   * of them owed (the day in the world's own state); false - none (given today, a world of none, the glade shut).
   */
  oweWorld(): boolean;
  /** Gifts of the seasons given now (../gifts.ts `paySeasonGifts`): each shown on a card of its own at the next calm moment. */
  season(kinds: readonly string[]): void;
  /** What the walkthrough reads (?debug). */
  state(): GiftsState;
}

const installed = new WeakMap<Game, Gifts>();
/** The cards of gifts, once installed (src/main.ts); the loop updates them (src/game/loop.ts). */
export const giftsOf = (g: Game): Gifts | undefined => installed.get(g);

/** The card of a gift of a season (WORLD-31): the gift with its name under the words «Подарунок для галявини!», one button. */
export const SEASON_CARD = { id: 'seasonGiftCard', who: '🎁', cls: 'gift-card season-gift', closeId: 'seasonGiftNo' } as const;
/**
 * The card of her parents' first set of the season (the customer 2026-12-11: «да, зима и осень сейчас, первый набор от
 * родителей»): the pictures of the things given under «Подарунок мами й тата» (winter) or «Подарунок тата» (the rubber boots).
 */
export const SET_CARD = { id: 'seasonSetCard', who: '🎁', cls: 'gift-card season-set', closeId: 'seasonSetNo' } as const;
/** The game seconds a calm screen is waited for before the first set is put on her all the same (the card follows at the next calm one). */
export const SET_PATIENCE_S = 25;
/** The words under the pictures: the father's own gift is the boots alone. */
export const setWords = (ids: readonly SeasonWearId[]): Key => (ids.length === 1 && ids[0] === 'season-wellies' ? 'shop_dad_get' : 'shop_parents_get');
/** The glade's flag of a gift of a season shown on its card (once - the card of the gifts of requests done before). */
export const toldFlag = (kind: string) => `gift_told_${kind}`;

export function installGifts(g: Game): Gifts {
  let calm = 0, open = false, actionsAt = '', withdrawn = 0, declined = 0, takenAway = false;
  // a deed out in the world or a task on: no card breaks into it, the gift waits for its end
  const inDeed = () => inTask() || (g.deed?.world === g.worldId && g.deed.on());
  // on the road to what has just opened (./offers.ts `road`) a gift waits too, her parents' first set with it
  const held = () => !offers.may('gift');
  // the gifts of the seasons: given on load for every sticker (a request done before they came), shown on their card
  // at once when a request gives one, and those given before - once, at her first entry to the glade after
  const season: string[] = [];
  let seasonLooked = '';
  if (paySeasonGifts(g.save).length) g.persist();
  // the pieces of the reserve, one a baby saved (./build/reserve-gifts.ts): shown on the same card at the next entry to the glade
  if (payReserveGifts(g.save).length) g.persist();
  // the first set of dominoes (../gifts.ts payDominoStart): no card - the cat tells of it at the glade (src/worlds/glade/index.ts)
  if (payDominoStart(g.save)) g.persist();
  // her parents' first set of the winter or the autumn: given at the first calm moment of her first place of that
  // season, once the prologue is told (a new game shows no things at home or in its middle), put on her at once and
  // shown on one card - the things and the card come together; a screen that is never calm (not for a story, a task or a screen in front of her) gives the things after SET_PATIENCE_S
  let setIds: SeasonWearId[] | null = null, setAge = 0, setCalm = 0, openCard: string = GIFT_CARD.id;
  const setOpen = () => prologueAtHome(g.save) && !prologueSeen(g.save);
  const giveSet = () => {
    const ids = giveFirstSet(g.save, placeSeasonNow() as 'winter' | 'autumn');
    if (!ids.length) return;
    g.persist(); void putSeason(); setIds = ids;
  };
  const showSet = () => {
    const ids = setIds!;
    open = true; openCard = SET_CARD.id; actionsAt = actionsNow(); offers.took('gift');
    const pictures = ids.map((id) => `<img src="${import.meta.env.BASE_URL}models/hero-season/icons/${id}.webp" alt="" draggable="false">`).join('');
    void chooseOne(SET_CARD, [{ id: 'set_0', icon: pictures, text: t(setWords(ids)), data: { gift: ids.join(',') } }]).then((i) => {
      open = false; calm = 0;
      if (i === -2) { withdrawn++; takenAway = true; return; }      // taken away: the same card after a long quiet
      takenAway = false;
      setIds = null;
    });
  };
  let drawn: Gift[] | null = null, last: ReadonlySet<string> = new Set(), from: string | null = null;
  // s of game time since a card of a gift owed was answered: the next one owed is not the next breath either
  let since = Infinity;
  const taken: string[] = [];

  const show = () => {
    const world = from ?? g.worldId;
    const three = drawn = giftsState.pretend ? giftsState.pretend.map(giftOf) : offerOf(g.save, world, Math.random, last);
    last = new Set(three.map(giftId));
    open = true; openCard = GIFT_CARD.id; actionsAt = actionsNow(); offers.took('gift');
    void chooseOne(GIFT_CARD, three.map((x, i) => ({ id: `gift_${i}`, icon: giftIcon(x), text: giftText(x), data: { gift: giftId(x) } }))).then((i) => {
      open = false; calm = 0;
      if (i === -2) { withdrawn++; takenAway = true; return; }      // taken away: three others after a long quiet
      takenAway = false; since = 0;
      drawn = null; from = null;
      if (i >= 0) { give(g.save, three[i]); taken.push(giftId(three[i])); } else declined++;
      paid(g.save);
      g.persist();
    });
  };

  const showSeason = () => {
    const kind = season[0];
    open = true; openCard = SEASON_CARD.id; actionsAt = actionsNow(); offers.took('gift');
    const name = giftText({ part: kind });
    void chooseOne(SEASON_CARD, [{ id: 'season_gift_0', icon: `<img src="${iconOf(kind)}" alt="" draggable="false">`, text: `${t('season_gift')} ${name}`, data: { gift: kind } }]).then((i) => {
      open = false; calm = 0;
      if (i === -2) { withdrawn++; takenAway = true; return; }      // taken away: the same gift after a long quiet
      takenAway = false;
      season.shift();
      const flags = g.save.worlds.glade?.flags;
      if (flags) flags[toldFlag(kind)] = true;
      g.persist();
    });
  };

  const api: Gifts = {
    update(dt, canMove) {
      since += dt;
      // in the glade: the gifts of the seasons she has and was never shown join the queue (once an entry)
      if (g.worldId !== seasonLooked) {
        seasonLooked = g.worldId;
        const flags = g.save.worlds.glade?.flags;
        if (g.worldId === PLACE && flags) for (const k of [...SEASON_SHAPES, ...RESERVE_SHAPES]) if ((partsOf(g.save)[k] ?? 0) > 0 && flags[toldFlag(k)] !== true && !season.includes(k)) season.push(k);
      }
      if (open) {
        if (!calmScreen(g, canMove) || inDeed() || held() || actionsNow() !== actionsAt || cardsHeld(openCard)) withdrawCard(openCard);
        return;
      }
      const quiet = calmScreen(g, canMove) && !cardsBusy() && !cardsHeld() && !actionShown() && !speaking();
      if (giftsState.setLet && g.started() && !held() && !setOpen() && !setIds && firstSetLeft(g.save, placeSeasonNow()).length) {
        // (the wait runs only while nothing is in front of her: a story, a task or a screen - she is not dressed in its middle)
        if (!g.busy && !g.paused) setAge += dt;
        setCalm = quiet ? setCalm + dt : 0;
        const wait = giftsState.wait ?? GIFT_WAIT_S;
        if (setCalm >= wait || setAge >= SET_PATIENCE_S) { const asked = setCalm >= wait; giveSet(); setAge = 0; setCalm = 0; if (asked) calm = wait; }
      } else { setAge = 0; setCalm = 0; }
      const owed = (g.save.giftsDue ?? 0) > 0 && giftsOpen(g.save);
      const due = !giftsState.held && (season.length > 0 || owed || setIds !== null) && g.started();
      if (!due || !calmScreen(g, canMove) || inDeed() || held() || cardsBusy() || cardsHeld() || actionShown() || speaking()) { calm = 0; return; }
      if (giftsState.wait === null && !setIds && !season.length && since < GIFT_AGAIN_S) { calm = 0; return; }
      if ((calm += dt) >= (giftsState.wait ?? (takenAway ? GIFT_AGAIN_S : GIFT_WAIT_S))) { if (setIds) showSet(); else if (season.length) showSeason(); else show(); }
    },
    oweWorld: () => {
      const ws = g.ws as unknown as Record<string, unknown>, day = giftsToday();
      if (!GIFTS[g.worldId] || !worldGiftDue(ws, day) || !owe(g.save)) return false;
      markWorldGift(ws, day); from = g.worldId; g.persist();
      return true;
    },
    owe: (world) => { const ok = owe(g.save); if (ok) { if (world) from = world; g.persist(); } return ok; },
    season: (kinds) => { for (const k of kinds) if (!season.includes(k)) season.push(k); },
    state: () => ({ set: setIds ? [...setIds] : [], due: g.save.giftsDue ?? 0, open, held: giftsState.held, from, offer: drawn?.map(giftId) ?? [], taken: [...taken], declined, withdrawn, season: [...season] }),
  };
  installed.set(g, api);
  return api;
}
