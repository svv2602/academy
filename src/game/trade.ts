/**
 * The trades of the characters (PLAY-28, the customer's word of 2026-11-21): a character whose chain is finished asks,
 * once a day, for some finds of the stash (src/game/stash.ts) and gives for them what the shop has not - a thing for
 * her or her pet, kept for ever, or 5 stars for finds of its own world, 15 for a "far" ask, finds of another open
 * world with a line of its story. A trade is never needed to finish a world, never happens by chance (what goes and
 * what comes is shown before the tap) and never when the finds are short: then nothing is spent. "Not now" costs
 * nothing - the same ask waits till the day is over. An ask of a world not open in the save is never chosen, so a
 * child never sees one she cannot make.
 *
 * What was traded today is the world's `ws.trade` (an optional field, no new version): the day and who traded.
 */
import type { Save, WorldState } from '../core/save';
import { openWorlds } from './cauldron';
import { COLLECT_KINDS, tierOf, type CollectKind } from './collections';
import { addToStash, canSpend, inStash, spend, STASH_MAX, type Need } from './stash';
import { has, petItem, petOpen } from './shop';
import { giveWear, hasWear, heroNew, isHerWear } from './wardrobe';

/**
 * The walkthrough's lever (?debug, src/game/debug.ts `__game.trade`): held, no character offers a trade - its talk goes as
 * it always did, straight to its game - so the blocks that replay a finished chain meet no choice; the block "trade"
 * lets it go. Never held in the game itself.
 */
export const tradeHold = { held: false };

/** The asks of the world played, for the walkthrough (?debug): set by its conversations (src/game/dialogue.ts), null - none. */
export const tradeHooks: { offer: ((who: string, day: string) => Offer | null) | null } = { offer: null };

/** Stars of a trade: an ask of its own world's finds, a far one (literals at `addStars`, as no-penalties.test reads them). */
export const TRADE_STARS = { own: 5, far: 15 } as const;

/**
 * What an ask gives: a thing (of the heroine or of a pet, `reward: 'trade'` in the shop), 'stars' (TRADE_STARS), or one
 * rare find of its own world for three common ones of it (PLAY-41, the customer's word of 2026-12-01: «три обычные → одна
 * редкая»; said with the shared `trade_rare`, no line of the character's own).
 */
export type TradeGift = { readonly item: string } | { readonly find: CollectKind } | 'stars';

/** Whether an ask is the trade «three common finds for a rare one». */
export const isRareTrade = (o: Offer): o is Offer & { gives: { find: CollectKind } } => o.gives !== 'stars' && 'find' in o.gives;
/** The thing an ask gives, or undefined (stars or a find). */
export const giftItem = (o: Offer): string | undefined => (o.gives !== 'stars' && 'item' in o.gives ? o.gives.item : undefined);

/** An ask: what it takes, what it gives; `far` - finds of another world (more stars, a line of its own). */
export interface Offer {
  readonly id: string;
  readonly need: Readonly<Partial<Record<CollectKind, number>>>;
  readonly gives: TradeGift;
  readonly far?: true;
  /**
   * A resident's favourite: one fruit of the garden by the Tree of its own world for its gift (part C3 of the cauldron,
   * src/game/garden.ts). Asked first when she has the fruit; said with the shared words only (no line of its own).
   */
  readonly fruit?: true;
}

/** A world's asks, by the id of the character that makes them. */
export type Trades = Readonly<Record<string, readonly Offer[]>>;

/** The kinds an ask takes, in its order. */
export const kindsOfOffer = (o: Offer) => Object.keys(o.need) as CollectKind[];

/**
 * Whether the thing an ask gives cannot be given: hers already (the shop's `has`, a pet's thing owned, her wardrobe's),
 * of a pet not found yet, or a dress or hairdo of the new heroine while the old one is shown.
 */
function given(s: Save, o: Offer): boolean {
  const id = giftItem(o);
  if (id === undefined) return false;          // stars or a find: given again any day
  // a dress or a hairdo of the new heroine: asked only while she is the one shown (?hero=new)
  if (isHerWear(id)) return !heroNew() || hasWear(s, id);
  const pet = petItem(id);
  return pet ? s.owned.includes(id) || !petOpen(s, pet.pet) : has(s, id);
}

/**
 * The asks a character may make in this save: every kind of each from an open world, and the thing it gives not hers
 * yet (a thing is given once; after that its ask is never made again) and not of a pet she has not found.
 */
export function shownOffers(s: Save, offers: readonly Offer[]): Offer[] {
  const open = openWorlds(s);
  return offers.filter((o) => kindsOfOffer(o).every((k) => open.has(COLLECT_KINDS[k].world)) && !given(s, o));
}

/** Whether `who` traded today in this world. */
export const tradedToday = (ws: Pick<WorldState, 'trade'>, who: string, day: string) => ws.trade?.day === day && Array.isArray(ws.trade.done) && ws.trade.done.includes(who);

/** A small number of a string: the same for the same day and character. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The ask of `who` today, or null: it traded today already, or it has nothing it may ask. The same all day (a child
 * who said "not now" finds it waiting); asking changes nothing.
 */
export function todayOffer(s: Save, ws: Pick<WorldState, 'trade'>, who: string, offers: readonly Offer[], day: string): Offer | null {
  if (tradedToday(ws, who, day)) return null;
  const list = shownOffers(s, offers);
  // its favourite fruit in her stash: asked before anything else (else the day's choice might never come to it)
  const fruit = list.find((o) => o.fruit && canSpend(s, o.need as Need));
  if (fruit) return fruit;
  const rest = list.filter((o) => !o.fruit);
  return rest.length ? rest[hash(`${day}|${who}`) % rest.length] : null;
}

/** For the picture of an ask: of each kind, how many she has, how many it takes, how many will be left (none when short). */
export function tradeSums(s: Pick<Save, 'stash'>, o: Offer): { kind: CollectKind; have: number; need: number; left: number | null }[] {
  return kindsOfOffer(o).map((kind) => {
    const have = inStash(s, kind), need = o.need[kind] ?? 0;
    return { kind, have, need, left: have >= need ? have - need : null };
  });
}

/** Whether the find an ask gives has no room in the stash (STASH_MAX): then the trade is not made - nothing would be lost. */
export const giftFull = (s: Pick<Save, 'stash'>, o: Offer) => isRareTrade(o) && inStash(s, o.gives.find) >= STASH_MAX;

/** Whether the trade can be made now: not traded today, the stash holds what it takes and has room for a find it gives. */
export const canTrade = (s: Save, ws: Pick<WorldState, 'trade'>, who: string, o: Offer, day: string) =>
  !tradedToday(ws, who, day) && canSpend(s, o.need as Need) && !giftFull(s, o);

/**
 * The trade, on the child's tap: the finds taken from the stash, the thing given (kept for ever in `owned`), the day
 * marked. Returns what it gave - the caller adds the stars of a 'stars' gift (TRADE_STARS, by `far`) - or null, and
 * nothing done, when it cannot be made. The caller stores the save.
 */
export function trade(s: Save, ws: WorldState, who: string, o: Offer, day: string): TradeGift | null {
  if (!canTrade(s, ws, who, o, day) || !spend(s, o.need as Need)) return null;
  const id = giftItem(o);
  if (id !== undefined && isHerWear(id)) giveWear(s, id);   // her wardrobe's (src/game/wardrobe.ts)
  else if (id !== undefined && !s.owned.includes(id)) s.owned.push(id);
  if (isRareTrade(o)) addToStash(s, o.gives.find);
  ws.trade = ws.trade?.day === day && Array.isArray(ws.trade.done) ? { day, done: [...ws.trade.done, who] } : { day, done: [who] };
  return o.gives;
}

/**
 * What is wrong with a world's asks: a kind not in COLLECT_KINDS, a number out of 1-5, 2-5 finds an own ask, 1-2 a far one;
 * a trade for a find - exactly three of one common kind of its own world for a rare one of it (PLAY-41).
 */
export function tradeProblems(trades: Trades, world: string): string[] {
  const out: string[] = [];
  for (const [who, offers] of Object.entries(trades)) {
    for (const o of offers) {
      const kinds = kindsOfOffer(o), n = kinds.reduce((a, k) => a + (o.need[k] ?? 0), 0);
      for (const k of kinds) if (!(k in COLLECT_KINDS)) out.push(`${who}/${o.id}: the kind "${k}" is unknown`);
      const far = kinds.some((k) => COLLECT_KINDS[k]?.world !== world);
      if (far !== !!o.far) out.push(`${who}/${o.id}: ${far ? 'finds of another world, not marked far' : 'marked far, but its finds are of its own world'}`);
      if (o.gives !== 'stars' && 'find' in o.gives) {
        const g = o.gives.find;
        if (o.far || o.fruit || kinds.length !== 1 || n !== 3 || tierOf(kinds[0]) !== 'common' || COLLECT_KINDS[kinds[0]]?.world !== world || 'grown' in (COLLECT_KINDS[kinds[0]] ?? {}))
          out.push(`${who}/${o.id}: a trade for a find takes three of one common find of its own world`);
        if (!(g in COLLECT_KINDS) || tierOf(g) !== 'rare' || COLLECT_KINDS[g].world !== world) out.push(`${who}/${o.id}: a trade for a find gives a rare find of its own world`);
        continue;
      }
      if (o.fruit) {
        // a favourite: one fruit of the garden of its own world, for a thing
        if (n !== 1 || kinds.some((k) => !('grown' in (COLLECT_KINDS[k] ?? {}))) || o.gives === 'stars') out.push(`${who}/${o.id}: a favourite is one fruit of the garden for a thing`);
        continue;
      }
      if (o.far ? n < 1 || n > 2 : n < 2 || n > 5) out.push(`${who}/${o.id}: ${n} finds (${o.far ? '1-2 far' : '2-5 own'})`);
    }
  }
  return out;
}
