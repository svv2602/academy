/**
 * The gifts of tasks for «Моя галявина» (PLAY-65; the customer's answer 4 of 2026-12-06: the plain pieces of the house
 * without count, the beautiful ones for tasks): after a funny word problem solved, a harder task («А складніше зможеш?»)
 * solved and - later - an order of the building (LEARN-45), a card offers three gifts and she takes one: a beautiful
 * piece of the world she is in, or a seed for a garden bed (PLAY-68). The card itself - ./gift-card.ts.
 *
 * - Whose: the pieces of a world are given in that world only (`GIFTS`, its residents give them for its games). The hub
 *   and the place itself are no world of residents: they give seeds only (the lead's decision of 2026-12-06, reversible).
 * - The three (`offerOf`): different pieces of the world, the ones she was given fewest of first; a seed takes the last
 *   place when she has an empty bed and no seed in her hands (the lead's rule of 2026-12-06 12:38), and one time in three
 *   besides, so the seeds are known as a gift. With no pieces of the world - three seeds of different plants, the ones she
 *   holds fewest of first. The seed of a world's card is its own plant (WORLD_PLANT of src/game/build/plants.ts: the
 *   first world's raspberry, the forest's blueberry, …), first of its seeds; the others, and all of the hub and the place,
 *   are the old four of the garden (GARDEN_PLANTS).
 * - The stock (src/core/save.ts, optional fields): `parts` - how many of each piece she was ever given; it only grows,
 *   and what she may still put is that less what stands on the plot (counted by the place, src/worlds/glade/); `seeds` -
 *   the seeds in her hands: the card gives one, planting takes one (`takeSeed`, the place's), the first comes with the
 *   first bed (`giveSeed`, the place's). Nothing given is ever taken back.
 * - The residents' own (PLAY-65: «their world's pieces, given by its residents for its games»): a game of a resident
 *   played again and solved, once a day a world, owes a card of that world's pieces (`worldGiftDue`, the day in the
 *   world's own state `ws.giftDay`, src/game/dialogue.ts); a funny word problem owes its own card as any.
 * - What is owed (`giftsDue`): a card a task earned and not yet shown, kept in the save so a reload loses none; at most
 *   `GIFTS_DUE_MAX`, and owed only while the glade is open to her (`giftsOpen`).
 *
 * The kinds are drawn by src/game/build/pieces.ts (whose they are to draw); this table only says who gives which.
 */
import type { Save } from '../core/save';
import { SEASON_GIFT } from './build/season-gifts';
import { RESERVE_GIFT } from './build/reserve-gifts';
import { babiesOf } from './rescued';
import type { Rng } from '../core/rng';
import { shuffle } from '../core/util';
import { GARDEN_PLANTS, PLANTS, WORLD_PLANT, type Plant } from './build/plants';
import { isBed, pieces, readBuild } from './build/grid';
import { YARD_SHAPES } from './build/yard';
import { DOMINO } from './build/domino';

/**
 * The beautiful pieces each world gives (the list of the author of the building, 2026-12-06): tints of the shapes of the
 * first version - a tint multiplies every colour of its shape, the glowing parts keep theirs, so no lamps; the beds and
 * flowerbeds are never tinted - and a bench and a little house for a guest in the world's colour, shapes given for tasks
 * only (REWARD_SHAPES of src/game/build/pieces.ts); last, the two shapes of the world's own (WORLD_FORMS of
 * src/game/build/pieces.ts, the customer's «да, делаем после публикации» of 2026-12-07; written out, as the walkthrough
 * reads this table from the source, and held equal to WORLD_FORMS by ./gifts.test.ts); ninth, the world's piece of the
 * stash of decor (src/game/build/yard.ts WORLD_DECOR, the customer 2026-12-11 «Все 13 + поднять стройку до 13 предметов»).
 * No kind is given by two worlds; none is a plain one.
 */
export const GIFTS: Readonly<Record<string, readonly string[]>> = {
  fairy: ['wall_lilac', 'wall_window_lilac', 'fence_rose', 'path_lilac', 'bench_lilac', 'pethouse_rose', 'rosearch', 'belllamp', 'bridge'],
  forest: ['wall_leaf', 'fence_moss', 'path_gold', 'floor_gold', 'bench_moss', 'pethouse_gold', 'logwall', 'stump', 'stumphouse'],
  sea: ['wall_window_sky', 'fence_sky', 'path_sky', 'floor_sky', 'bench_sky', 'pethouse_sky', 'shellfence', 'coralbed', 'pier'],
  sweet: ['wall_petal', 'wall_window_petal', 'fence_lilac', 'path_rose', 'bench_petal', 'pethouse_petal', 'gingerwall', 'candylamp', 'eclairbench'],
  sky: ['wall_gold', 'wall_window_gold', 'fence_gold', 'floor_lilac', 'bench_gold', 'pethouse_lilac', 'cloudstep', 'vane', 'cloudswing'],
};
/**
 * The card of an order of the place (LEARN-45, src/game/job-offer.ts; the customer's «второй» of 2026-12-11): the first of
 * its three is a piece of the yard (src/game/build/yard.ts YARD_SHAPES) - the one she was given fewest of, the simple ones
 * first (their order) - and the rest the first world's, as the orders gave before.
 */
export const YARD = 'yard';
/** The world whose pieces fill a card of the yard after its piece. */
export const YARD_WITH = 'fairy';
/** How many gifts a card offers. */
export const OFFER = 3;
/** The cards owed at most: a run of problems solved on the board brings no flood of cards. */
export const GIFTS_DUE_MAX = 3;
/**
 * The walls of the worlds come as a kit (the customer's «да, так» of 2026-12-07 ≈15:54): one card gives four sections of
 * such a wall - a house needs many of them, a window or a bench one. The rest - one a card, as before.
 */
export const KIT = 4;
export const KIT_KINDS: readonly string[] = ['wall_lilac', 'wall_leaf', 'wall_petal', 'wall_gold', 'logwall', 'gingerwall'];
/**
 * The dominoes of «Ланцюжок доміно» (./build/domino.ts; the customer 2026-12-13 «Набор ×10 + подарки ×5»): a first set of
 * DOMINO_START given once the glade is open (`payDominoStart`, no card: the cat tells of it there), then DOMINO_CARD a
 * card, offered among the three of a world's card (one in DOMINO_ONE_IN, `offerOf`) while she was given fewer than DOMINO_MAX.
 */
export const DOMINO_START = 10, DOMINO_CARD = 5, DOMINO_MAX = 40, DOMINO_ONE_IN = 4;
/** How many of its piece a card of `part` gives: `KIT` of a wall of a world, DOMINO_CARD dominoes, else one. */
export const kitOf = (part: string): number => (KIT_KINDS.includes(part) ? KIT : part === DOMINO ? DOMINO_CARD : 1);
/** The place whose beds the seeds are for (its world's key in the save). */
export const PLACE = 'glade';

/** A gift of a card: a piece of the building, or a seed of a plant. */
export type Gift = { readonly part: string } | { readonly seed: Plant };
export const isSeed = (x: Gift): x is { readonly seed: Plant } => 'seed' in x;
/** The id of a gift: the kind of a piece, `seed_<plant>` of a seed. */
export const giftId = (x: Gift): string => (isSeed(x) ? `seed_${x.seed}` : x.part);
/** The gift of an id (`giftId` back): `seed_<plant>` of a plant of the game is a seed, anything else a piece. */
export const giftOf = (id: string): Gift => (id.startsWith('seed_') && (PLANTS as readonly string[]).includes(id.slice(5)) ? { seed: id.slice(5) as Plant } : { part: id });

/** How many of each piece she was ever given (read, never written here). */
export const partsOf = (s: Pick<Save, 'parts'>): Readonly<Record<string, number>> => s.parts ?? {};
/** The seeds in her hands, by plant (read, never written here). */
export const seedsOf = (s: Pick<Save, 'seeds'>): Readonly<Partial<Record<Plant, number>>> => (s.seeds ?? {}) as Partial<Record<Plant, number>>;
const seedsIn = (s: Pick<Save, 'seeds'>) => PLANTS.reduce((n, p) => n + (seedsOf(s)[p] ?? 0), 0);

/** Gives her the gift picked: its piece (`kitOf` of it), or one seed into her hands. */
export function give(s: Save, x: Gift): void {
  if (isSeed(x)) giveSeed(s, x.seed);
  else (s.parts ??= {})[x.part] = (s.parts[x.part] ?? 0) + kitOf(x.part);
}
/** One seed of `plant` into her hands (a card; the first one with the first bed - the place calls it). */
export function giveSeed(s: Save, plant: Plant): void {
  (s.seeds ??= {})[plant] = (s.seeds[plant] ?? 0) + 1;
}
/** Takes one seed of `plant` from her hands to plant it; false - she has none (nothing changes). */
export function takeSeed(s: Save, plant: Plant): boolean {
  const n = s.seeds?.[plant] ?? 0;
  if (n < 1) return false;
  if (n === 1) delete s.seeds![plant]; else s.seeds![plant] = n - 1;
  return true;
}

/**
 * The beds of the place: the cells whose piece is a bed (src/game/build/grid.ts) - all of them, and those planted
 * (`worlds.glade.beds` has an entry for them). Read only - the card comes in other worlds too, and a damaged field of the
 * plot is the place's to keep aside; it counts no bed here.
 */
export function bedsOf(s: Pick<Save, 'worlds'>): { all: number; planted: number } {
  const ws = s.worlds?.[PLACE] as unknown as Record<string, unknown> | undefined;
  if (!ws) return { all: 0, planted: 0 };
  // both plots of the place: the first in its own state, the second (its «Розширення», 2026-12-09) in `north`
  const north = ws.north && typeof ws.north === 'object' && !Array.isArray(ws.north) ? ws.north as Record<string, unknown> : null;
  let all = 0, planted = 0;
  for (const field of north ? [ws, north] : [ws]) {
    const r = readBuild(field.build, { w: 1, d: 1, h: 1 });
    if (r.state !== 'ok') continue;
    const beds = field.beds && typeof field.beds === 'object' && !Array.isArray(field.beds) ? field.beds as Record<string, unknown> : {};
    const cells = [...new Set(pieces(r.grid).filter((p) => isBed(p.piece.kind)).map((p) => `${p.x},${p.z}`))];
    all += cells.length; planted += cells.filter((k) => beds[k]).length;
  }
  return { all, planted };
}
/** The empty beds of the place: bed cells with nothing planted there (`bedsOf`). */
export function emptyBeds(s: Pick<Save, 'worlds'>): number {
  const b = bedsOf(s);
  return b.all - b.planted;
}

/** `xs` with the ones of fewest `have` first, those of the same count in the order of `rng`; the ones of the `last` card after all the others. */
const fewestFirst = <T>(xs: readonly T[], have: (x: T) => number, rng: Rng, last: (x: T) => boolean = () => false): T[] =>
  shuffle([...xs], rng).sort((a, b) => Number(last(a)) - Number(last(b)) || have(a) - have(b));

/**
 * The three gifts of a card in `world` (see the head of the file). Draws from `rng` only; the same save, world and rng
 * give the same three. `last` - the ids of the card before this one: its gifts come after the others, so two cards in a
 * row are not the same three (the audit of 2026-12-23).
 */
export function offerOf(s: Save, world: string, rng: Rng, last: ReadonlySet<string> = new Set()): Gift[] {
  if (world === YARD) {
    const have = (k: string) => partsOf(s)[k] ?? 0;
    const yard = [...YARD_SHAPES].sort((a, b) => Number(last.has(a)) - Number(last.has(b)) || have(a) - have(b))[0];
    return [{ part: yard }, ...offerOf(s, YARD_WITH, rng, last).slice(0, OFFER - 1)];
  }
  const parts = GIFTS[world] ?? [];
  // a world's own plant is always among its seeds and first (WORLD_PLANT); the rest of the old four of the garden
  const own = WORLD_PLANT[world];
  const seeds = [...(own ? [own] : []), ...fewestFirst(GARDEN_PLANTS, (p) => seedsOf(s)[p] ?? 0, rng, (p) => last.has(`seed_${p}`))].map((seed): Gift => ({ seed }));
  if (!parts.length) return seeds.slice(0, OFFER);
  // fewest cards first: a kit counts by its cards (a wall given once is four sections), not by its sections
  const out: Gift[] = fewestFirst(parts, (k) => Math.ceil((partsOf(s)[k] ?? 0) / kitOf(k)), rng, (k) => last.has(k)).map((part) => ({ part }));
  // a seed in the last place: an empty bed and no seed in her hands, one time in three besides; seeds fill what pieces lack
  const seedLast = rng() < 1 / 3 || (emptyBeds(s) > 0 && seedsIn(s) === 0);
  const keep = Math.min(out.length, seedLast ? OFFER - 1 : OFFER);
  const three = [...out.slice(0, keep), ...seeds.slice(0, OFFER - keep)];
  // the dominoes (DOMINO_CARD): in the place of the last piece one card in DOMINO_ONE_IN, once the first set is hers and
  // while she was given fewer than DOMINO_MAX - a toy beside the world's pieces, never crowding them out
  const have = partsOf(s)[DOMINO] ?? 0;
  if (have > 0 && have < DOMINO_MAX && keep > 0 && rng() < 1 / DOMINO_ONE_IN) three[keep - 1] = { part: DOMINO };
  return three;
}

/** Whether the world's own card of the day is still to give: none given, or on an earlier day (a later day - the clock turned back - not today). */
export function worldGiftDue(ws: Readonly<Record<string, unknown>>, day: string): boolean {
  const d = ws.giftDay;
  return typeof d !== 'string' || d < day;
}
/** The world's own card given on `day`. */
export function markWorldGift(ws: Record<string, unknown>, day: string): void { ws.giftDay = day; }

/** Whether a gift may be owed now: the glade is open to her - the first world played. */
export const giftsOpen = (s: Pick<Save, 'worlds'>): boolean => s.worlds?.fairy?.final === true;
/** A task earned a card: one more owed, up to `GIFTS_DUE_MAX`; nothing while the glade is not open to her. */
export function owe(s: Save): boolean {
  if (!giftsOpen(s)) return false;
  s.giftsDue = Math.min(GIFTS_DUE_MAX, (s.giftsDue ?? 0) + 1);
  return true;
}
/** A card shown and answered (a gift taken or ✕): one less owed. */
export function paid(s: Save): void {
  const n = (s.giftsDue ?? 0) - 1;
  if (n > 0) s.giftsDue = n; else delete s.giftsDue;
}

/**
 * The gifts of the seasons (./build/season-gifts.ts): each cell of the map of the year whose sticker she has gives its
 * piece once - `parts` counts what she was ever given (it only grows; placed pieces stay counted), so a gift given is
 * never given again, placed or not. Called on every load (a request done before the gifts came gets its gift too) and
 * after a sticker. Returns the kinds given now.
 */
export function paySeasonGifts(s: Save): string[] {
  const out: string[] = [];
  for (const [key, got] of Object.entries(s.year?.stickers ?? {})) {
    const kind = SEASON_GIFT[key];
    if (got !== true || !kind || (s.parts?.[kind] ?? 0) > 0) continue;
    give(s, { part: kind });
    out.push(kind);
  }
  return out;
}

/**
 * The pieces of the reserve (./build/reserve-gifts.ts): one for every baby saved, the piece of its land; given on every
 * load, as the gifts of the seasons (a baby saved before they came brings its piece too). `parts` only grows: a piece
 * stood or given is not given again. The kinds given now.
 */
export function payReserveGifts(s: Save): string[] {
  const out: string[] = [];
  for (const baby of babiesOf(s)) {
    const kind = RESERVE_GIFT[baby];
    if ((s.parts?.[kind] ?? 0) > 0) continue;
    give(s, { part: kind });
    out.push(kind);
  }
  return out;
}

/**
 * The first set of dominoes (DOMINO_START): given once, as soon as the glade is open to her (on every load, as the gifts
 * of the seasons - a player of before gets it too); `parts` only grows, so it is never given twice. True - given now.
 */
export function payDominoStart(s: Save): boolean {
  if (!giftsOpen(s) || (s.parts?.[DOMINO] ?? 0) > 0) return false;
  (s.parts ??= {})[DOMINO] = DOMINO_START;
  return true;
}
