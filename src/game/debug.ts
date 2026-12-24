import { offers, type OfferKind } from './offers';
import { laneHold } from './lane-hold';
import { idleLead } from './idle-lead';
import { handHint } from './hand-hint';
import { achScenes } from './achievements';
import * as THREE from 'three';
import type { SeasonThing } from './hero-season';
import { RECIPES, WORLD_POTIONS, kindsOfRecipe, makesOf, shownRecipes } from './cauldron';
import { COLLECT_KINDS } from './collections';
import { parting } from './parting';
import { askBy, askOf, askStage } from './potion-ask';
import { potionPlaces } from './potion-place';
import { wishedPotions } from './potion-wish';
import { clipFor, dropped, inTask, keepLine, letLine, laterLog, musicPlaying, soundHeld, speaking, voiceLog, waitingLines } from '../core/audio';
import { voiceNow } from '../core/voice';
import { shardsSettled } from './dialogue';
import { tuning } from '../core/tuning';
import { createRng } from '../core/rng';
import { canvasText } from '../core/canvas-text';
import { CAT_TAP_Y } from './companion';
import { uTime } from '../core/materials';
import { introState } from './intro-wait';
import { cheatTask, runTask, showTask, type TaskResult } from './taskviews/panel';
import { riddleExample } from './tasks/riddle';
import { measureOf, type MeasureMode } from './tasks/measure';
import { riddleDayOf, riddleDayState } from './riddle-day';
import { heroPrintsOf } from './hero-prints';
import { giftsOf, giftsState } from './gift-card';
import { jobsOf, jobsState } from './job-offer';
import { EARLY_BED_LET, earlyBedState } from './early-bed-hold';
import { ERRAND_LET, errandHold } from './errand-play';
import { catRaceState } from './cat-race';
import { bookNewState, freshOf } from '../ui/book-new';
import { bookState, bookThings } from '../ui/book';
import { artPending, bankSource, setArtSource } from '../ui/book-art';
import { drawingView } from '../ui/drawing-view';
import { JUICE_ON, juiceState, reducedMotion } from '../ui/juice';
import { DAYTIME_HOUR, daytime, daytimeState } from './daytime';
import { daytimeWordsState } from './daytime-words';
import { SEASON_KEY, placeSeason, season, seasonState, uSnow, type Season } from './season';
import { seasonsHere } from './season-pack';
import { snowState } from './snow';
import { CHANGES } from './changes';
import { frameTimes } from './frame-times';
import { moonState, phaseNow } from './meadow/moon';
import { cloudShadeState } from './cloud-shade';
import { warm } from '../core/warm';
import { RES_LOW, res } from '../core/quality';
import { ALL_TALES } from '../s3/resident-tales';
import { artOf } from './taskviews/riddle';
import { artNames, artState } from '../core/art';
import { iconOf, signsPending, textOf } from '../ui/icons';
import { PET_GEAR, wearPetGear, type PetGearId, type PetWearer } from './petgear';
import { WORLD_OF_POTION } from './shop';
import type { TaskType } from './tasks/types';
import { worldTaskDoor, worldTaskOf } from './worldtasks/core';
import { blockersOf, insideOf } from './worldtasks/blockers';
import { transition } from './transition';
import type { Game } from './context';
import type { SpokenKey } from '../ui/strings';
import { achState, queue } from '../ui/achieve';
import { breakHold } from '../ui/session';
import { giftState } from '../ui/welcome';
import { waitingKey, waitingState } from './waiting';
import { dayKey } from './playtime';
import { mysteryHold } from './mystery-stars';
import { dailyStars, englishStars } from './mystery';
import { exploreOf, fillExplore } from './explore';
import { knownWorlds } from './artifacts';
import { EXPLORE_WORDS, afterFinale, exploreLeadOf } from './explore-lead';
import { partyHold, partyOf } from './final-party';
import { easelState } from '../ui/easel';
import { guideState, type HintsChoice } from './guide-rule';
import { cpaHold, cpaOf, type Cpa } from './tasks/cpa';
import { over, played, stopPoint, type StopWhere } from './stops';
import { describeWorld, look, missing, problems, type Need } from './describe';
import type { WorldItem } from './world';
import { moreAuto } from '../ui/dare';
import { checkAuto, withCatCheck } from './cat-check';
import { generate } from './tasks/index';
import { tradeHold, tradeHooks } from './trade';
import { dailyDay, dailyState } from './daily-find';
import { tradeState } from '../ui/trade';
import { natureState } from '../core/nature';
import { clearErrors, errors } from '../core/errlog';
import { carry, perform } from './hero-acts';
import { DRESSES, HAIRDOS, SHOES, giveWear, outfitOf, setShoeColor, wear as wearOutfit, wearPlaceSeason } from './wardrobe';
import type { WardrobeSave } from '../core/save';

/** Pictures of the book drawn for the walkthrough (`__game.bookArt.fake`): a postcard 16:9, the rest square; a colour by name. */
const fakeArt = {
  known: (n: string) => n.startsWith('book-') || n.startsWith('sky-post-') || n.startsWith('school-') || /^[a-z]+:card-/.test(n),
  async load(n: string) {
    const card = n.startsWith('book-card-'), c = document.createElement('canvas');
    c.width = card ? 768 : 192; c.height = card ? 432 : 192;
    const x = c.getContext('2d'), hue = [...n].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 0);
    if (x) { x.fillStyle = `hsl(${hue} 70% 75%)`; x.fillRect(0, 0, c.width, c.height); x.fillStyle = `hsl(${(hue + 180) % 360} 60% 45%)`; x.beginPath(); x.arc(c.width / 2, c.height / 2, c.height / 3, 0, Math.PI * 2); x.fill(); }
    const img = new Image(); img.src = c.toDataURL('image/png');
    await img.decode();
    return img;
  },
};
import { wingsGiven, wingsNow } from './world-wings';

/** The text of the error made on purpose by `__game.errors.fail` (the walkthrough excuses exactly it, once). */
export const FAIL_TEXT = 'broken on purpose by __game.errors.fail()';

/** The key of the tab's storage that keeps the walkthrough's lever of the gift (`__game.gift`) over a reload. */
export const GIFT_HOLD = 'amw-gift-hold';
/** The walkthrough's moment of the gift of the day (ms), kept for the tab over reloads (src/ui/welcome.ts giftState.at). */
export const GIFT_AT = 'amw-gift-at';
/** The same for the walkthrough's lever of the break (`__game.brk`). */
export const BREAK_HOLD = 'amw-break-hold';
/** The same for the walkthrough's lever of the mysterious stars (`__game.mystery`). */
export const MYSTERY_HOLD = 'amw-mystery-hold';
/** The same for its lever `all` (`__game.mystery.all()`): a star at every place of the world - the measure of the draw calls. */
export const MYSTERY_ALL = 'amw-mystery-all';
/** The same for the walkthrough's lever of the trades of the characters (`__game.trade`). */
export const TRADE_HOLD = 'amw-trade-hold';
/** «А ще одну?» let go (src/ui/dare.ts moreAuto): under ?debug it is answered «Іншим разом» by itself unless this is set. */
export const MORE_LET = 'amw-more-let';
/** The problem of the day let go (PLAY-63): under ?debug it is held unless this is set (src/game/riddle-day.ts riddleDayState). */
export const RIDDLE_DAY_LET = 'amw-riddle-day-let';
/** The cards of the gifts of tasks let go (sessionStorage): they stay so through a reload of the page. */
export const GIFTS_LET = 'amw-gifts-let';
/** The orders of the building let go (sessionStorage): they stay so through a reload of the page. */
export const JOBS_LET = 'amw-jobs-let';
/** The book let open on what is new (src/ui/book-new.ts): under ?debug it opens on the shelf unless this is set. */
export const BOOK_NEW_LET = 'amw-book-new-let';

/** What only the world has: its characters and tasks, and the right move for a task of its own on screen. */
export interface DebugExtras {
  npcs: unknown;
  /**
   * The world's own objects and commands, laid into window.__game as they are, under their own names (the first
   * world: the state of its star search and of its butterflies, the debug show of "sort" in the world). The members
   * of __game below win over a name of the same.
   */
  more: Record<string, unknown>;
  talk(id: string): void;
  /** Does the right thing for a task of the world on screen; returns what it did, or '' when there is none. */
  cheatWorld(): string;
}

/** The change of world as window.__game shows it (src/game/travel.ts). */
export interface DebugTravel { readonly world: string; readonly active: boolean; go(id: string): Promise<boolean>; readonly built?: DebugBuilt | null }
/** What the world played built, as far as window.__game reads it (null between two worlds): its own items of the world description, if it hands any in. */
export interface DebugBuilt { items?(): readonly WorldItem[]; readonly frame?: { goal(): { x: number; z: number } | null } }

/**
 * Test/debug hook (ARCH-11): window.__game, only with ?debug or on the development server. The walkthrough
 * (tools/shot.mjs) reads and writes these very objects, so they are handed out as they are, never copied; the flags
 * are getters over `g`, read at the moment of the question. Returns what a change of world calls with the debug part
 * of the new world: `npcs`, `talk`, `cheat` and the world's own names are then the new world's.
 */
export function exposeDebug(g: Game, extras: DebugExtras, travel: DebugTravel): (next: DebugExtras) => void {
  // The walkthrough's lever of the gift of the day, pulled in this tab before (window.__game.gift below).
  try { giftState.held = sessionStorage.getItem(GIFT_HOLD) === '1'; } catch { /* ignore */ }
  try { const at = Number(sessionStorage.getItem(GIFT_AT)); giftState.at = at > 0 ? at : null; } catch { /* ignore */ }
  try { breakHold.held = sessionStorage.getItem(BREAK_HOLD) === '1'; } catch { /* ignore */ }
  try { mysteryHold.held = sessionStorage.getItem(MYSTERY_HOLD) === '1'; } catch { /* ignore */ }
  try { mysteryHold.all = sessionStorage.getItem(MYSTERY_ALL) === '1'; } catch { /* ignore */ }
  try { tradeHold.held = sessionStorage.getItem(TRADE_HOLD) === '1'; } catch { /* ignore */ }
  checkAuto.held = true;   // no example with the cat's own answer (./cat-check.ts) but in the block that plays one: `__game.check.next()`
  moreAuto.always = false;
  try { if (sessionStorage.getItem(MORE_LET) === '1') moreAuto.always = null; } catch { /* ignore */ }
  laneHold.held = true;   // the yellow stars in lanes are not taken on the walkthrough's way (`__game.lanes.release()`)
  achScenes.on = false;   // every achievement has its scene under ?debug (the walkthrough expects them); `__game.ach.limit(true)` turns the limit on
  handHint.on = false;   // and the hand that shows how to walk (src/game/hand-hint.ts)
  idleLead.on = false;   // the nudge after a stand-still is off under ?debug too (src/game/idle-lead.ts)
  partyHold.held = true;   // no party after a world's final (./final-party.ts) until `__game.party.release()`
  offers.on = false;   // the guard of the game's own offers is off under ?debug, like the cards held below; `__game.offers.on()` turns it on
  waitingState.held = true;   // the cat's line of what waits today after the meeting: `__game.waitToday.release()`
  catRaceState.held = true;   // the ball of yarn and the cat's card of the catch-up: `__game.catRaceLever.release()`
  riddleDayState.held = true;
  try { riddleDayState.held = sessionStorage.getItem(RIDDLE_DAY_LET) !== '1'; } catch { /* ignore */ }
  giftsState.held = true; giftsState.setLet = false;
  try { giftsState.held = sessionStorage.getItem(GIFTS_LET) !== '1'; } catch { /* ignore */ }
  jobsState.held = true;
  try { jobsState.held = sessionStorage.getItem(JOBS_LET) !== '1'; } catch { /* ignore */ }
  earlyBedState.held = true;
  try { earlyBedState.held = sessionStorage.getItem(EARLY_BED_LET) !== '1'; } catch { /* ignore */ }
  // the errands of the day (./errand-play.ts) are held as well, until the walkthrough's step of them lets them go
  errandHold.held = true;
  try { errandHold.held = sessionStorage.getItem(ERRAND_LET) !== '1'; } catch { /* ignore */ }
  bookNewState.held = true;
  try { bookNewState.held = sessionStorage.getItem(BOOK_NEW_LET) !== '1'; } catch { /* ignore */ }
  juiceState.on = false;
  try { juiceState.on = sessionStorage.getItem(JUICE_ON) === '1'; } catch { /* ignore */ }
  const { hero, cat, cam, save, flies, scene, camera, renderer } = g;
  let world = extras;
  // The description of the world played at the moment of the question (ARCH-16): null for a world that hands in no items.
  const described = (): WorldItem[] | null => { const built = travel.built; return built?.items ? describeWorld(g, built.items()) : null; };
  const game: Record<string, unknown> = {
    hero, cat, cam, save, flies, scene, camera, renderer, THREE, npcs: world.npcs, voice: voiceLog, dropped, tuning,
    // the world's scene waiting after the prologue (src/game/intro-wait.ts): the walkthrough reads it and moves its clock
    intro: introState,
    /** She walks to (x, z) by herself, as after a tap on the ground there (src/game/player.ts `auto`). */
    walkTo: (x: number, z: number) => { g.auto = { x, z, stuck: 0, last: 1e9 }; },
    /** She is walking by herself to a place (`walkTo`, a tap on the ground). */
    get walking() { return g.auto !== null; },
    get busy() { return g.busy; },
    /** The picture is lost (src/core/contextloss.ts): the game stands. */
    get dark() { return g.dark; },
    /** Where a tap on the cat aims, m over its feet (src/game/companion.ts). */
    catTapY: CAT_TAP_Y,
    /** The pet that follows the heroine (PLAY-09), null when none: its actor, for the measure of the feet (tools/feet.mjs). */
    get pet() { return g.pets.follower; },
    /**
     * The change of world (TECH-15, src/game/travel.ts): `world` is the id of the world played, `travel(id)` changes
     * it and settles when the frame is open again (true - in the world asked for, false - back in the one before),
     * `transitioning` is true from the call to that moment.
     */
    get world() { return travel.world; },
    get transitioning() { return travel.active; },
    travel(id: string) { return travel.go(id); },
    /**
     * The bank of pictures (src/core/art.ts): `pending` - its loads not settled yet (a picture is measured once it is 0);
     * `off(true)` - every picture as if the build had none (the cards of the funny word problems, the book), `off(false)` back;
     * `names()` - the pictures the build holds; `of(id)` - the picture of a story or an order (null: none).
     */
    art: { get pending() { return artState.pending; }, off(v: boolean) { artState.off = v; return artState.off; }, names: artNames, of: artOf },
    /**
     * The menus' signs (src/ui/icons.ts): `text(el)` - the text of an element as it reads with its emoji, a drawn sign
     * read as the emoji it stands for (a price, a tab); `of(el)` - the emoji of one sign; `pending` - drawn signs still loading.
     */
    icons: { text: (el: Node | null) => (el ? textOf(el) : ''), of: (el: Element | null) => (el ? iconOf(el) : ''), get pending() { return signsPending(); } },
    /**
     * The description of the world played (ARCH-16, src/game/describe.ts), after a change of world - of the new one:
     * `items` - the points of the world template as plain values ({ kind, id, at, how, after, done, active }, `done` and
     * `active` read now); `missing(need)` - what the description lacks of the template, in its words (`need`: how many
     * of a kind are enough, by default the numbers of the template); `itemProblems` - where it disagrees with what the
     * world declares. All three are null for a world that hands in no items: it has no description.
     */
    get items() { const d = described(); return d && look(d); },
    missing(need?: Need) { const d = described(); return d && missing(d, need); },
    get itemProblems() { const d = described(); return d && problems(g.world, d); },
    /** The sound for the walkthrough: the notes of the music that plays (null in silence), is a line sounding, which clip a speaker says a line with. */
    get music() { return musicPlaying(); },
    get speaking() { return speaking(); },
    /**
     * The words of events that wait for a quiet moment (VOICE-17, src/core/voice.ts): `waiting` - the ids that wait now;
     * `later` - what the queue did since the page loaded (`waited`, `said`, `atOnce`, `expired`, `crowded`, `stale`, `cleared`).
     */
    get waiting() { return waitingLines(); },
    later: laterLog,
    /** Says a line as a story does, with its subtitle: the walkthrough's own way to have the cat speaking when an event comes. */
    say(key: SpokenKey) { return g.speech.line(key, 'story'); },
    /** The line sounding now does not end until `letLine()` (src/core/voice.ts keepLine): neither clip nor timer of real time ends it. */
    keepLine: () => keepLine(),
    letLine: () => letLine(),
    /** Draws the counters again from the save (the walkthrough's: stars it set itself, the bubble kept clear of the row). */
    hud() { g.refreshHud(); },
    /** What holds the voice (src/core/voice.ts voiceNow, src/core/audio.ts soundHeld) and whether the picture is lost: for a report of a chain that stands. */
    get voiceNow() { return { ...voiceNow(), ...soundHeld(), dark: g.dark }; },
    clipFor,
    /** The shards whose "go on" was decided (src/game/dialogue.ts): said, or not, once their thanks ended. */
    get shardsSettled() { return shardsSettled.n; },
    /** The planner of spoken lines: is a task open for it, and the line a tap on the bubble or the cat would repeat. */
    get inTask() { return inTask(); },
    get line() { return g.speech.shown?.key ?? null; },
    /** The bubble's line is a condition shown silently (src/game/speech.ts `silent`): read, never said. */
    get lineSilent() { return g.speech.shown?.silent === true; },
    get finale() { return g.finale; },
    /**
     * The achievements (PLAY-08): `scene` - the one whose card is on screen, else null; `shown` - scenes ended since the
     * launch, `log` - their ids in order; `queue` - received, scene not shown yet; `hold()` / `release()` - the walkthrough's
     * own lever around a block a scene would disturb (the game never holds them), `held` - whether it is pulled;
     * `stop(where)` - a stop point now.
     */
    ach: {
      get scene() { return achState.scene; },
      get shown() { return achState.shown; },
      get log() { return [...achState.log]; },
      get queue() { return queue(g); },
      get held() { return achState.held; },
      /** The limit of the scenes (src/game/achievements.ts `achScenes`): off under ?debug; `limit(true)` for the pass that watches it. */
      limit(on: boolean) { achScenes.on = on; },
      hold() { achState.held = true; },
      release() { achState.held = false; },
      stop(where: StopWhere) { return stopPoint(where, g); },
      /** The stop points of "Play" over since the page loaded. */
      get plays() { return played.n; },
      /** The stop points over since the page loaded, by place ('finale', 'book', ...). */
      get over() { return { ...over }; },
    },
    /**
     * The gift of the day (PLAY-21, src/ui/welcome.ts): `hold()` - no gift, the meeting is the same-day welcome back,
     * `release()` - the gift by the clock again, `held` - whether it is pulled; `pin(ms)` - the day of the gift read from
     * that moment, not the clock (null - the clock again). The walkthrough's own lever (R61: the saves
     * of its pieces do not depend on the real date), never the game's; it lasts for the tab (sessionStorage), reloads too.
     */
    /**
     * The funny word problem of the day (PLAY-63, src/game/riddle-day.ts): held under ?debug until `release()`, or its card
     * would come into the blocks of every piece; `day(key)` - the day taken as today (null: the real one); `wait(s)` - the
     * seconds of a calm screen before the card (null: the game's own); `state()` -
     * today, whether it is due, the card open, the problem played, the save's mark, how many solved and withdrawn.
     */
    /**
     * Her footprints (src/game/hero-prints.ts): `state()` - the prints alive (where, which foot, in what, how faded), the
     * mesh shown and in the scene; `ground(x, z)` - what a foot leaves a print in there (null: nothing, or the world
     * keeps none); `age(s)` - every print older by `s` seconds at once (the melting).
     */
    heroPrints: {
      state: () => heroPrintsOf(g)?.state() ?? null,
      /** Whether the world played keeps prints at all (WorldGround.print). */
      keeps: () => !!g.ground.print,
      ground: (x: number, z: number) => g.ground.print?.(x, z) ?? null,
      /** The height of the ground there, as the prints are laid on it (WorldGround.height). */
      height: (x: number, z: number) => g.ground.height(x, z),
      age: (s: number) => heroPrintsOf(g)?.age(s),
    },
    /** The guard of the offers the game makes by itself (src/game/offers.ts): off under ?debug until the walkthrough turns it on. */
    /** The yellow stars in lanes (src/game/lane-hold.ts): held under ?debug. */
    lanes: { hold: () => { laneHold.held = true; }, release: () => { laneHold.held = false; } },
    /** The nudge after a stand-still (./idle-lead.ts): `skip(s)` - she has stood for s seconds more; `said` - the words it chose. */
    idle: { on: () => { idleLead.on = true; }, off: () => { idleLead.on = false; }, skip: (s: number) => { idleLead.skip = s; }, get said() { return [...idleLead.said]; } },
    hand: { on: () => { handHint.on = true; }, off: () => { handHint.on = false; } },
    offers: {
      on: () => { offers.on = true; offers.reset(); },
      off: () => { offers.on = false; },
      /** An offer of `kind` taken at once, as a shown card would (the window closes). */
      take: (kind: OfferKind) => offers.took(kind),
      may: (kind: OfferKind) => offers.may(kind),
      state: () => offers.state(),
    },
    waitToday: {
      get held() { return waitingState.held; },
      hold() { waitingState.held = true; },
      release() { waitingState.held = false; },
      /** The line the meeting would say now: `newDay` - a meeting of a new day. */
      key: (newDay: boolean) => waitingKey(g.save, dayKey(new Date()), g.world.id, newDay),
    },
    catRaceLever: {
      hold() { catRaceState.held = true; },
      release() { catRaceState.held = false; },
      day(key: string | null) { catRaceState.day = key; },
      /** The seconds of a calm screen before the card (null: the game's own). */
      wait(s: number | null) { catRaceState.wait = s; },
    },
    riddleDay: {
      get held() { return riddleDayState.held; },
      hold() { riddleDayState.held = true; try { sessionStorage.removeItem(RIDDLE_DAY_LET); } catch { /* ignore */ } },
      release() { riddleDayState.held = false; try { sessionStorage.setItem(RIDDLE_DAY_LET, '1'); } catch { /* ignore */ } },
      day(key: string | null) { riddleDayState.day = key; },
      /** The seconds of a calm screen before the card (null: the game's own). */
      wait(s: number | null) { riddleDayState.wait = s; },
      state: () => riddleDayOf(g)?.state() ?? null,
    },
    /**
     * The cards of the gifts of tasks for «Моя галявина» (PLAY-65, src/game/gift-card.ts): held under ?debug until
     * `release()`, or a card earned by a problem would come into the blocks of other pieces; `owe()` - a card earned, as
     * a task does (false while the glade is not open to her); `wait(s)` - the seconds of a calm screen before it (null:
     * the game's own); `pretend(ids)` - the gifts of the next cards (the longest words measured); `state()` - owed, open,
     * held, the three drawn, what was taken, declined, withdrawn.
     */
    gifts: {
      get held() { return giftsState.held; },
      hold() { giftsState.held = true; try { sessionStorage.removeItem(GIFTS_LET); } catch { /* ignore */ } },
      release() { giftsState.held = false; try { sessionStorage.setItem(GIFTS_LET, '1'); } catch { /* ignore */ } },
      owe: () => giftsOf(g)?.owe() ?? false,
      wait(s: number | null) { giftsState.wait = s; },
      /** The first set of her parents' season (wardrobe.ts giveFirstSet) is given at the next calm moment: held under ?debug until this. */
      letSet(on: boolean) { giftsState.setLet = on; },
      /** The day the world's own cards take as today (null: the real one). */
      day(key: string | null) { giftsState.day = key; },
      /** The gifts (ids, `seed_<plant>` for a seed) the next cards show instead of drawn ones; null - drawn again. */
      pretend(ids: string[] | null) { giftsState.pretend = ids; },
      state: () => giftsOf(g)?.state() ?? null,
    },
    /**
     * The orders of the building on «Моя галявина» (LEARN-45, src/game/job-offer.ts): held under ?debug until `release()`,
     * or the cat's card would come into the blocks of the building; `day(key)` - the day taken as today (null: the real
     * one); `wait(s)` - the seconds of a calm screen before the card (null: the game's own); `state()` - today, solved
     * today, offered this visit, the card open, the order played, the counts, the last order's id.
     */
    /**
     * The book opening on what is new (src/ui/book-new.ts): held under ?debug until `release()` - it opens on the shelf,
     * nothing lit; `state()` - the thing it opened on last, and the keys new now.
     */
    /** The times of the frames (./frame-times.ts): how many so far, and what they were since a count. */
    frames: { count: () => frameTimes.count, since: (from: number) => frameTimes.since(from) },
    /** The night sky's moon (./meadow/moon.ts): `phase(p)` - the phase shown (0 new .. 0.5 full; null - the device's date), `state`. */
    moon: {
      phase(p: number | null) { moonState.pinned = p; },
      get state() { return { phase: phaseNow(), pinned: moonState.pinned }; },
    },
    /** The shadows of clouds on the ground (./cloud-shade.ts): on, off, every material's strength (null - each world's own), the state. */
    cloudShade: {
      on() { cloudShadeState.on = true; }, off() { cloudShadeState.on = false; },
      strength(k: number | null) { cloudShadeState.strength(k); },
      get state() { return { on: cloudShadeState.on, materials: cloudShadeState.count }; },
    },
    /** The warm-ups of the worlds drawn (src/core/warm.ts): ms, things shown and drawn uncut, programs before and after. */
    warm: { done: () => warm.done.slice() },
    /**
     * The resolution before the tier (src/core/quality.ts `res`): `s` drawn now (percent), the last `changes`, `auto(on)` -
     * the game moves it by itself (under ?debug off unless `&res=auto`), `hold(s)` - draw this share (null - let go).
     */
    quality: {
      res: {
        get s() { return res.s; }, get on() { return res.on; }, get held() { return res.held; },
        changes: () => res.changes.slice(),
        auto: (on = true) => { res.on = on; res.apply(); },
        hold: (s: number | null) => { res.held = s === null ? null : Math.min(100, Math.max(RES_LOW, Math.round(s))); res.apply(); },
      },
    },
    /**
     * The hour of the day (src/game/daytime.ts): noon under ?debug; `set(hour)` shows that hour in every world (kept
     * through a reload), `set(null)` noon again; `state` - the hour, the evening and the morning (0..1) shown now.
     */
    daytime: {
      set(h: number | null) { daytimeState.pinned = h ?? 12; try { if (h === null) sessionStorage.removeItem(DAYTIME_HOUR); else sessionStorage.setItem(DAYTIME_HOUR, String(h)); } catch { /* ignore */ } },
      get state() { return { ...daytime.state }; },
      /** No pin: the hour of the device's clock and the parent's «Час доби», as in the game (not kept through a reload; `set` pins again). */
      free() { daytimeState.pinned = null; },
      /** The cat's words of the night and the morning let while the hour is pinned (./daytime-words.ts); `said` - what the save holds. */
      words(on: boolean) { daytimeWordsState.let = on; },
      get said() { return { ...(g.save.daytimeSaid ?? {}) }; },
    },
    /**
     * The seasons of the worlds (./season.ts, WORLD-31): the summer under ?debug; `set(season)` shows that season in the
     * worlds made for it from the next world entered (kept through a reload: reload or travel to see it) and lets its
     * requests of a season be asked (./season.ts `seasonAsked`, even the summer's), `set(null)` the summer again, unasked; `state` - the season of the world played, its place, the pin, whether the pack of the seasons is here
     * (its lines can be said), how many materials took the snow, and
     * the map of the year in the save.
     */
    season: {
      set(s: Season | null) { seasonState.pinned = s ?? 'summer'; seasonState.set = s !== null; seasonState.calendar = null; try { if (s === null) sessionStorage.removeItem(SEASON_KEY); else sessionStorage.setItem(SEASON_KEY, s); } catch { /* ignore */ } },
      get state() { return { ...season, pinned: seasonState.pinned, pack: seasonsHere(), snow: snowState.count, year: structuredClone(g.save.year ?? {}), wants: placeSeason(season.place, g.save, new Date(), season.chosen) }; },
      /**
       * No pin: the season goes by a device calendar showing `s` and by the parent's «Пора року», as in the game (not kept
       * through a reload; `set` pins again). `wants` of `state` - what the place played would show now (./season-apply.ts).
       */
      calendar(s: Season) { seasonState.pinned = null; seasonState.set = true; seasonState.calendar = s; },
      /** The strength of the snow of the shaders (./snow.ts): 0 in a world with none, the sea's winter. */
      get uSnow() { return uSnow.value; },
    },
    /**
     * The juice of the screen (src/ui/juice.ts): off under ?debug - the walkthrough taps hundreds of times - until `on()`;
     * `state` - on or off, how many springs, bursts, flashes and pops were shown, pieces flying, the frame loop running.
     */
    juice: {
      on() { juiceState.on = true; try { sessionStorage.setItem(JUICE_ON, '1'); } catch { /* ignore */ } },
      off() { juiceState.on = false; juiceState.still = false; try { sessionStorage.removeItem(JUICE_ON); } catch { /* ignore */ } },
      /** The pieces stand still in the air (true) for a picture of them, or fly on (false). */
      still(v: boolean) { juiceState.still = v; },
      get state() { const s = juiceState; return { on: s.on, springs: s.springs, bursts: s.bursts, flashes: s.flashes, pops: s.pops, live: s.live, running: s.running, reduced: reducedMotion() }; },
    },
    bookNew: {
      get held() { return bookNewState.held; },
      hold() { bookNewState.held = true; try { sessionStorage.removeItem(BOOK_NEW_LET); } catch { /* ignore */ } },
      release() { bookNewState.held = false; try { sessionStorage.setItem(BOOK_NEW_LET, '1'); } catch { /* ignore */ } },
      state: () => ({ opensOn: bookState.opensOn, fresh: freshOf(g.save, bookThings(g.save)).map((x) => x.key), seen: g.save.bookSeen?.length ?? null }),
      /** The rows of «Що змінилось у світах» (src/game/changes.ts CHANGES): the full book changes every one of them. */
      changeRows: () => CHANGES.map((r) => ({ world: r.world, key: r.key, prefix: !!r.prefix, values: Object.keys(r.looks) })),
    },
    /**
     * The book's pictures (src/ui/book-art.ts): `fake(true)` - every picture of the book there, drawn here (a data address,
     * no request): the full book measures its pages with pictures before their files are in the bank; `fake(false)` - the
     * bank of the build again. `pending` - pictures being loaded now.
     */
    bookArt: {
      fake(on: boolean) { setArtSource(on ? fakeArt : bankSource); },
      get pending() { return artPending(); },
      /** What the large view shows: 'drawing', a picture's name, null - closed (src/ui/drawing-view.ts). */
      get shown() { return drawingView.what; },
    },
    jobs: {
      get held() { return jobsState.held; },
      hold() { jobsState.held = true; try { sessionStorage.removeItem(JOBS_LET); } catch { /* ignore */ } },
      release() { jobsState.held = false; try { sessionStorage.setItem(JOBS_LET, '1'); } catch { /* ignore */ } },
      day(key: string | null) { jobsState.day = key; },
      wait(s: number | null) { jobsState.wait = s; },
      state: () => jobsOf(g)?.state() ?? null,
    },
    /** The break (PLAY-20, src/ui/session.ts): `hold()` - no card at the points, `release()` - the card when its minutes come. */
    brk: {
      get held() { return breakHold.held; },
      hold() { breakHold.held = true; try { sessionStorage.setItem(BREAK_HOLD, '1'); } catch { /* ignore */ } },
      release() { breakHold.held = false; try { sessionStorage.removeItem(BREAK_HOLD); } catch { /* ignore */ } },
    },
    /**
     * The mysterious stars (src/game/mystery-stars.ts): `hold()` - none in any world, `release()` - by the clock again,
     * `day(key)` - the day they are of (null: today), `today` - the stars of the day in the world played (id, kind, step, pos, solved),
     * `open(id)` - what the action button does at that star; `all(on)` - a star at every place of the world, not the ten of
     * the day (the worst case for the measure of the draw calls), `drawn` - whether they are drawn this frame (`showR`). The walkthrough's own lever (R61), never the game's; the hold
     * lasts for the tab (sessionStorage).
     */
    // the explorer's key (PLAY-36, ./explore.ts): a world's points, `fill` gives them up to a share; `lead` - in the world played
    explore: {
      // as the key counts them (./explore-lead.ts): a world off the shelf of the hub («Заповідник», world 6) has no points
      points: (id: string = g.worldId) => { const w = knownWorlds().find((k) => k.id === id && k.shelf !== undefined); return w ? exploreOf(g.save, w) : null; },
      fill: (id: string, share: number) => { const w = knownWorlds().find((k) => k.id === id); if (!w) return null; const e = fillExplore(g.save, w, share); g.persist(); return e; },
      lead: () => { const l = exploreLeadOf(g); const p = l?.leading(); return { leading: p ? { x: p.x, z: p.z } : null, words: Object.values(EXPLORE_WORDS).filter((k) => g.ws.flags[k] === true) }; },
      // the picture left undone as the chip under the counters shows it (./explore-lead.ts); null - none
      waiting: () => { const w = exploreLeadOf(g)?.waiting(); return w ? { world: w.world, found: [...w.found], of: w.of, ready: w.ready } : null; },
    },
    /**
     * The party after a world's final (./final-party.ts): held under ?debug, `release()` lets the next final have it; `play()` -
     * the end of a final once more in the world played (no scene of its own), `skip(s)` - s more of the time she has to come.
     */
    party: {
      hold: () => { partyHold.held = true; },
      release: () => { partyHold.held = false; },
      play: () => { void afterFinale(g, async () => {}, (g.worldId === 'forest' ? 'forest_free' : 'free') as SpokenKey); },
      skip: (s: number) => partyOf(g)?.skip(s),
      state: () => { const p = partyOf(g), at = p?.goal(); return p ? { ...p.state(), goal: at ? { x: at.x, z: at.z } : null } : null; },
    },
    mystery: {
      get held() { return mysteryHold.held; },
      hold() { mysteryHold.held = true; try { sessionStorage.setItem(MYSTERY_HOLD, '1'); } catch { /* ignore */ } },
      release() { mysteryHold.held = false; try { sessionStorage.removeItem(MYSTERY_HOLD); } catch { /* ignore */ } },
      day(key: string | null) { mysteryHold.day = key; },
      all(on = true) { mysteryHold.all = on; try { if (on) sessionStorage.setItem(MYSTERY_ALL, '1'); else sessionStorage.removeItem(MYSTERY_ALL); } catch { /* ignore */ } },
      get drawn() { return g.mystery.drawn; },
      /** How many places the world played names (0: none, the world has no mysterious stars) and its `showR` (null: always drawn). */
      get places() { return g.world.mystery?.spots.length ?? 0; },
      /** Where the world's places are (each on ground she walks, its test): the walkthrough stands at one away from the stars of the day. */
      get placesAt() { return (g.world.mystery?.spots ?? []).map((p) => ({ x: p.x, z: p.z })); },
      get showR() { return g.world.mystery?.showR ?? null; },
      get today() { return g.mystery.today; },
      /** The first day of `month` ('2029-11') with a green addition or subtraction star in this world, counted from the date alone (no scene, no frames); null: none. */
      greenSumDay(month: string) {
        const n = g.world.mystery?.spots.length ?? 0, english = englishStars(g.save);
        for (let d = 1; d <= 28; d++) {
          const key = `${month}-${String(d).padStart(2, '0')}`;
          if (dailyStars(g.world.id, key, n, english).some((x) => x.kind === 'green' && ['add', 'sub'].includes(x.step))) return key;
        }
        return null;
      },
      unsolved: () => g.mystery.unsolved(),
      open(id: number) { const s = g.mystery.today.find((x) => x.id === id); const spot = s && g.mystery.spots.find((p) => p.pos === s.pos); if (spot?.on()) spot.run(); return !!spot; },
    },
    /**
     * The easel of the world played (src/game/easel.ts, PLAY-29): `open()` - what its action button does (false: none
     * here, or open already); `card` - the open card (src/ui/easel.ts): whether open, the cells set, the pieces lying by
     * it; `setAll()` - every piece lying by it dropped on its cell, as a finger would.
     */
    /**
     * The cat's sparkles (src/game/guide.ts): what they show now, the seconds with no progress, whether a tap on the cat
     * asked for the way; `choice(c)` sets the parent's choice (Save.hints), `ask()` asks as a tap on the cat does.
     */
    guide: {
      get state() { const { show, a, fresh, quiet, asked, choice } = guideState; return { show, a, fresh, quiet, asked, choice }; },
      choice: (c: HintsChoice) => { if (c === 'world') delete g.save.hints; else g.save.hints = c; },
      ask: () => guideState.ask(),
      /** Where the world's own sparkles lead now (BuiltWorld.goal), as x and z; null - nowhere. */
      goal: () => { const v = travel.built?.frame?.goal(); return v ? { x: v.x, z: v.z } : null; },
    },
    /**
     * The steps «things → picture → numbers» of the number tasks (src/game/tasks/cpa.ts): `step(level)` - the one a task
     * of that level is drawn at now; `hold(n)` fixes it for every task (null - the world's again).
     */
    cpa: {
      step: (level: number) => cpaOf(level),
      hold: (n: Cpa | null) => { cpaHold.step = n; },
    },
    easel: {
      open: () => g.easel.open(),
      get card() { return { open: easelState.open, set: [...easelState.set], loose: [...easelState.loose] }; },
      setAll: () => { easelState.setAll?.(); },
      /** Its hints (the customer's word of 2026-11-27): the sign over it, whether it is the cat's goal, the lead after the first piece. */
      get hints() { return g.easel.state(); },
    },
    /**
     * The finds of the collections in the world played (src/game/collect-items.ts, PLAY-25), read only: each with its id,
     * kind, way, where it is now (`pos`, a butterfly flies), the ground under it and whether it is found. Nothing here
     * takes one: the walkthrough walks, jumps and taps as she would.
     */
    collect: {
      get items() {
        return g.collect.items.map((i) => ({ id: i.id, kind: i.kind, way: i.way, flock: i.flock, x: i.pos.x, y: i.pos.y, z: i.pos.z,
          home: { x: i.home.x, z: i.home.z }, ground: g.groundY(i.pos.x, i.pos.z), taken: i.taken }));
      },
      /** The finds grown again today (src/game/regrow.ts, PLAY-40): number of the day, kind, place, whether taken. */
      get regrown() { return g.collect.regrown(); },
      /** The find of the day lying out now (src/game/daily-find.ts), null - none. */
      get daily() { return g.collect.daily(); },
      /** The recipes she sees now (src/game/cauldron.ts shownRecipes): id,
       * `brews` - how many potions one brew puts in her stock (a world's potion two, src/game/recipes.ts makesOf). */
      recipes: () => shownRecipes(g.save).map((r) => ({ id: r.id, brews: makesOf(r) })),
      /** The top of a support at (x, z) for feet that high (WorldGround.support), null where there is none. */
      support: (x: number, z: number, feet: number) => g.ground.support?.(x, z, feet) ?? null,
      /** The relief at (x, z), without the supports. */
      ground: (x: number, z: number) => g.groundY(x, z),
    },
    gift: {
      get held() { return giftState.held; },
      hold() { giftState.held = true; try { sessionStorage.setItem(GIFT_HOLD, '1'); } catch { /* ignore */ } },
      release() { giftState.held = false; try { sessionStorage.removeItem(GIFT_HOLD); } catch { /* ignore */ } },
      /** The moment the gift reads its day from (ms; null - the clock again), kept over reloads: one day for a whole block. */
      get at() { return giftState.at; },
      pin(at: number | null) {
        giftState.at = at;
        try { if (at === null) sessionStorage.removeItem(GIFT_AT); else sessionStorage.setItem(GIFT_AT, String(at)); } catch { /* ignore */ }
      },
    },
    /** Seconds of game time: a frame counts at most 0.05 s, so on a slow machine it runs behind the wall clock. */
    get time() { return uTime.value; },
    /** The next scene (a conversation or the finale) throws once, right after it has taken the controls. */
    failNext() { g.failNext = true; },
    teleport(x: number, z: number) { parting.clear(); g.auto = null; hero.root.position.set(x, g.groundY(x, z), z); },
    /** Whether a walker of radius `r` at (x, z) stands clear of the world's obstacles (WorldGround.resolve leaves it there). */
    free(x: number, z: number, r: number) { const p = { x, z }; g.ground.resolve(p, r); return Math.hypot(p.x - x, p.z - z) < 1e-6; },
    closeup(d: number | null) { g.camOverride = d; },
    /** The least pitch of the camera (null - none): a picture of a pose from the side (the sitting of src/game/perch.ts). */
    pitchMin(p: number | null) { g.camPitchMin = p; },
    /** She carries something in her hands (`true`) or no longer: the carrying clips without a scene (src/game/hero-acts.ts carry). */
    heroCarry(on: boolean) { carry('debug', on); },
    /**
     * Plays a pose of hers by the game names of her clips (src/game/hero-acts.ts perform), the controls taken not ending it.
     * Not `pose`: a world's own lever of that name (the sea's, tools/sea-grey.mjs) would be hidden by a shared one.
     */
    heroPose(names: string[]) { perform(names, undefined, true); },
    /**
     * The wardrobe (src/game/wardrobe.ts): `give` hands her pairs, dresses and hairdos (`'all'` - every one),
     * `wear` puts one on,
     * `shoeColor` colours the shoes (null - white); each paints her at once and stores the save. `state` - what she wears.
     */
    wardrobe: {
      give(ids: string[] | 'all') { for (const id of ids === 'all' ? [...SHOES, ...DRESSES, ...HAIRDOS] : ids) giveWear(g.save, id); g.persist(); },
      wear(id: string) { const ok = wearOutfit(g.save, id); g.heroRig.setLook(g.save); g.persist(); return ok; },
      shoeColor(c: string | null) { const ok = setShoeColor(g.save, c); g.heroRig.setLook(g.save); g.persist(); return ok; },
      state: () => ({ ...outfitOf(g.save), owned: [...(g.save.wardrobe?.owned ?? [])] }),
      /**
       * The new heroine's season wear (src/game/hero-season.ts, ?hero=new): puts these things on her (none with []),
       * bringing its model on the first call; resolves with whether they are on. The save is not touched.
       */
      /** The colours her hairdo and the scalp under it show now (src/game/hero.ts hairShades); null with her own hair. */
      shades() { return g.heroRig.hairShades?.() ?? null; },
      season(things: SeasonThing[]) { return g.heroRig.wearSeason?.(things) ?? Promise.resolve(false); },
      /**
       * The medallion of the Wheel of the Year on the new heroine (src/game/hero.ts wearAmulet): null none, [] dim, else
       * these seasons' stones lit; resolves with whether it is shown. The save is not touched (the seasons' code holds it).
       */
      amulet(lit: Season[] | null) { return g.heroRig.wearAmulet?.(lit) ?? Promise.resolve(false); },
      /** The season of her place, as the seasons' code tells it (src/game/wardrobe.ts wearPlaceSeason). */
      place(season: Season | null) { return wearPlaceSeason(season); },
      /** Puts the wardrobe back as a check found it (null - none), paints her and stores the save. */
      restore(w: WardrobeSave | null) { if (w) g.save.wardrobe = w; else delete g.save.wardrobe; g.heroRig.setLook(g.save); g.persist(); },
    },
    /** The camera behind her at once where it glides to, the next frame (the budget's measures, tools/grey-route.mjs). */
    settleCamera() { g.camSnap = true; },
    /** s of game time each frame steps from now (null: the real time again), the budget's measure (src/game/context.ts frameStep). */
    stepFrames(s: number | null) { g.frameStep = s; },
    /**
     * The transition between worlds (TECH-15), stopped at the point `p` of its closing (0 - open, 1 - closed, with the
     * loading ring at `progress`); null lets it go. `fade` is the transition itself: its state (`phase`, `active`,
     * `closed`, `frames`) and its commands (`start`, `setProgress`, `ready`).
     */
    transition(p: number | null, progress?: number) { transition.freeze(p, progress); },
    /**
     * Frames with no game time while true (pictures that must match): the world, the creatures and the companions stand
     * still. Everything on game time waits too - a change of world under it does not close until it is let go.
     */
    still(v: boolean) { g.still = v; },
    /** Whether frames are drawn with no game time now (`still`). */
    get isStill() { return g.still; },
    fade: transition,
    talk(id: string) { world.talk(id); },
    /**
     * The trades of the characters (PLAY-28, src/game/trade.ts): the ask of `who` on `day` (today by default) in the world
     * played, null - none; `day(d)` - the day the game takes as today (also the find of the day's), null - the date;
     * `card` - the card open now and its ask (src/ui/trade.ts); `hold()` / `release()` - no character offers a trade
     * while held (the walkthrough holds it but in its block "trade").
     */
    /**
     * «А ще одну?» (src/ui/dare.ts): held - answered «Іншим разом» without the card (the walkthrough's default, a game again
     * of a finished chain is no part of most blocks); `yes()` - the next card answered «Так!» by itself (a block that
     * plays a game again, with ./replay-prep.mjs); `release()` - the card shown (kept through a reload), `hold()` - back.
     */
    more: {
      get held() { return moreAuto.always === false; },
      yes() { moreAuto.once = true; },
      hold() { moreAuto.always = false; moreAuto.once = null; try { sessionStorage.removeItem(MORE_LET); } catch { /* ignore */ } },
      release() { moreAuto.always = null; moreAuto.once = null; try { sessionStorage.setItem(MORE_LET, '1'); } catch { /* ignore */ } },
    },
    /**
     * «Перевір мене!» (./cat-check.ts): held - no example comes with the cat's own answer (the walkthrough's default);
     * `next('right' | 'wrong')` - the next example of addition or take away the planner gives does, the cat right or
     * wrong; `release()` - by the game's own count, `hold()` - back.
     */
    check: {
      get held() { return checkAuto.held; },
      get since() { return g.save.catCheck ?? null; },
      next(how: 'right' | 'wrong') { checkAuto.next = how; },
      /** Opens such an example of `type` on `level` at once, the cat right or wrong as named; resolves as `__game.task` does. */
      open(type: 'add' | 'sub', level: number, how: 'right' | 'wrong', seed = 'check') {
        g.busy = true;
        checkAuto.next = how;
        const rng = createRng(seed), spec = withCatCheck({}, generate(type, level, rng), rng);
        return g.task(() => showTask(spec, g.hooksFor('🐱'))).finally(() => { g.busy = false; });
      },
      hold() { checkAuto.held = true; checkAuto.next = null; },
      release() { checkAuto.held = false; checkAuto.next = null; },
    },
    trade: {
      get held() { return tradeHold.held; },
      hold() { tradeHold.held = true; try { sessionStorage.setItem(TRADE_HOLD, '1'); } catch { /* ignore */ } },
      release() { tradeHold.held = false; try { sessionStorage.removeItem(TRADE_HOLD); } catch { /* ignore */ } },
      offer: (who: string, day?: string) => tradeHooks.offer?.(who, day ?? dailyDay()) ?? null,
      day(d: string | null) { dailyState.day = d; },
      get card() { return { open: tradeState.open, offer: tradeState.offer }; },
    },
    /**
     * The wings of the world played (src/game/world-wings.ts): its resident, the wings, the potion and the price, whether
     * they are hers, whether its words of offering were said, the mark of the book; null - a world with none.
     */
    wings: () => {
      const o = wingsNow.offer;
      return o ? { ...o, given: wingsGiven(g.save, o), offered: g.ws.flags[`wings_offered_${o.who}`] === true, mark: g.ws.marks?.wings?.v ?? null } : null;
    },
    /** The sounds of nature (src/core/nature.ts): the place playing, made by a worker or not, in how long, how many MB. */
    nature: () => ({ ...natureState, made: [...natureState.made] }),
    /**
     * The journal of errors (src/core/errlog.ts): `list()` - its entries; `fail(kind)` - an error on purpose, uncaught
     * ('error', thrown on the next turn) or unheard ('rejection'), with the text FAIL_TEXT the walkthrough excuses; `clear()`.
     */
    errors: {
      list: () => errors(),
      fail: (kind: 'error' | 'rejection' = 'error') => {
        if (kind === 'rejection') void Promise.reject(new Error(FAIL_TEXT));
        else setTimeout(() => { throw new Error(FAIL_TEXT); }, 0);
      },
      clear: () => clearErrors(),
    },
    /**
     * The potions of the worlds and the residents' asks (part C2 of the cauldron, src/game/potion-ask.ts): `on(v)` - shown
     * or not (WORLD_POTIONS, on since every place is in); `stage(who)` - off, hint, ask or given; `flags(who)` - its
     * marks in the save of its world (hint, told, asked, given); `place(world)` - the place of its potion (its potion,
     * whether its recipe is shown, taken, acting, near, at its foot, where it is), null - none made; `ask(world)` - its
     * resident's ask (who, the potion, whether it hints, the stage), null - none.
     */
    potions: {
      on(v: boolean) { WORLD_POTIONS.on = v; },
      get isOn() { return WORLD_POTIONS.on; },
      stage: (who: string) => { const a = askBy(who); return a ? askStage(g.save, a) : null; },
      place: (world: string) => {
        const p = potionPlaces.get(world), potion = Object.entries(WORLD_OF_POTION).find(([, w]) => w === world)?.[0] ?? null;
        // brewable: its recipe shown (every kind of it from a world open) - only then the cat tells of it
        const brewable = shownRecipes(g.save).some((r) => r.gives === potion);
        // wished: the cat told of the place, its potion first at the cauldron (PLAY-48, src/game/potion-wish.ts)
        return p ? { potion, brewable, wished: wishedPotions(g.save).some((x) => x === potion), taken: p.taken(), acting: p.acting(), near: p.near(), around: p.around(), at: { x: p.at.x, y: p.at.y, z: p.at.z } } : null;
      },
      /** The ask of `world`'s resident: who asks, the potion, its stage - null, none there. */
      ask: (world: string) => { const a = askOf(world); return a ? { who: a.who, potion: a.potion, hints: a.hint !== false, stage: askStage(g.save, a) } : null; },
      /**
       * The walkthrough's lever for the ask (never the game's): `openFor(world)` gives the save an empty part of every
       * world its resident's potion needs and has not (its recipe shown: the ask instead of the hint), returns their ids;
       * `close(ids)` takes those parts away again. Both store the save.
       */
      openFor: (world: string) => {
        const a = askOf(world), r = a && RECIPES.find((x) => x.gives === a.potion);
        if (!r) return [];
        const ids = [...new Set(kindsOfRecipe(r).map((k) => COLLECT_KINDS[k].world))].filter((id) => id !== 'any' && !g.save.worlds[id]);
        for (const id of ids) g.save.worlds[id] = { quests: {}, final: false, starsTaken: [], flags: {}, pos: null };
        g.persist();
        return ids;
      },
      close: (ids: string[]) => { for (const id of ids) delete g.save.worlds[id]; g.persist(); },
      flags: (who: string) => { const a = askBy(who), f = (a && g.save.worlds[a.world]?.flags) || {}; return Object.fromEntries(['hint', 'told', 'asked', 'given'].map((k) => [k, f[`potion_${k}_${who}`] === true])); },
    },
    /**
     * The task played in the world now (src/game/worldtasks/core.ts), whatever its kind: `solve()`, `wrong()` (one wrong
     * move), `close()` (the close button), and `state` - its kind, phase (input / mistake / solved / closed), wrong moves,
     * the rung of the hint on screen, its middle; null when none is open. `blockers()` - what stands between the camera
     * and the task now (./worldtasks/blockers.ts), the heroine and the cat aside; empty - it is seen whole; null - none open.
     */
    worldTask: Object.assign(worldTaskDoor(g), {
      blockers: () => { const s = worldTaskOf(g); return s ? blockersOf(scene, camera.position, s, [hero.root, cat.root]) : null; },
      /** The solid things on the task's own place (./worldtasks/blockers.ts insideOf), the heroine and the cat aside; null - none open. */
      inside: () => { const s = worldTaskOf(g); return s ? insideOf(scene, s, [hero.root, cat.root]) : null; },
    }),
    /**
     * A panel task of `type` and `level` opened now, as a character would (the cat's hooks, the helpers of her stock):
     * the walkthrough's way to the helpers of a task (src/game/helpers.ts). The game stands while it is open; the
     * promise settles with its result. Nothing is recorded: no level, no stars. It goes through `g.task`, as every
     * task of the game does: its end cuts its own lines off - a question or a hint left sounding would turn away the
     * story line said next (the cat's "deal of the day" of the shop opened right after, a run of 2026-11-21).
     * `seed`: the task of that seed (src/core/rng.ts), not the game's next one - the walkthrough opens the worst task of a
     * kind so (tools/worst-tasks.json, the block `worst` of tools/shot.mjs), whatever chance gave the run.
     */
    task(type: TaskType, level: number, seed?: string): Promise<TaskResult> {
      g.busy = true;
      return g.task(() => runTask(type, level, g.hooksFor('🐱'), seed === undefined ? g.rng : createRng(seed))).finally(() => { g.busy = false; });
    },
    /**
     * A task of «Міри» of `mode` - the reserve's `cm` and `weigh`, which the kind given apart never draws - as `task` opens
     * one: its numbers from `seed`, nothing recorded. The walkthrough measures the worst of them so (tools/worst-tasks.json).
     */
    measure(mode: MeasureMode, level: number, seed: string): Promise<TaskResult> {
      g.busy = true;
      return g.task(() => showTask(measureOf(mode, level, createRng(seed)), g.hooksFor('🐱'))).finally(() => { g.busy = false; });
    },
    /**
     * A funny word problem of that very story (src/s3/riddle-tales.ts, LEARN-41), as `task` opens one: on its own level,
     * its numbers from `seed`, nothing recorded - the walkthrough plays a catch so, whatever a seed would draw.
     */
    riddle(id: string, seed = id): Promise<TaskResult> {
      const tale = ALL_TALES.find((t) => t.id === id);
      if (!tale) return Promise.reject(new Error(`no story "${id}"`));
      g.busy = true;
      return g.task(() => showTask(riddleExample(tale.level, tale, createRng(seed)), g.hooksFor('🐱'))).finally(() => { g.busy = false; });
    },
    /** Puts a thing of the pets on (src/game/petgear.ts; null: none), for the pictures of the fitting and the walkthrough. */
    wearPet(pet: PetWearer, id: PetGearId | null) { wearPetGear(g.petGear, pet, id); return Object.keys(g.petGear).length; },
    /** The thing shown on each pet and the bone it hangs under (null: none shown). */
    petWorn() {
      const out: Record<string, string | null> = { cat: null, fawn: null, catBone: null, fawnBone: null };
      for (const [id, o] of Object.entries(g.petGear)) {
        if (!o?.visible) continue;
        const pet = PET_GEAR[id as PetGearId].pet;
        out[pet] = id; out[`${pet}Bone`] = o.parent?.name ?? null;
      }
      return out;
    },
    /** The labels drawn on a canvas in the world: how many, of them in a fallback font, of those drawn again in the game's (core/canvas-text.ts). */
    canvasText,
    /** Does the right thing for whatever task is on screen; returns what it did. */
    cheat() {
      const done = world.cheatWorld();
      if (done) return done;
      return cheatTask() ? 'panel' : '';
    },
  };
  // The world's own names join the ones above, which win; a change of world takes the names of the world left away
  // and lays in the new one's. The shared members stay the very same objects: the walkthrough keeps hold of them.
  const shared = new Set(Object.keys(game));
  const lay = (more: Record<string, unknown>) => { for (const [k, v] of Object.entries(more)) if (!shared.has(k)) game[k] = v; };
  lay(world.more);
  (window as unknown as Record<string, unknown>).__game = game;
  return (next) => {
    for (const k of Object.keys(world.more)) if (!shared.has(k)) delete game[k];
    world = next;
    game.npcs = next.npcs;
    lay(next.more);
  };
}
