/**
 * The collections (PLAY-25, the rule; the things in the world: ./collect-items.ts). A world lays out sets of small finds
 * (butterflies, acorns, mushrooms, feathers...): each find gives a star, a whole set five more and its row in the book,
 * every set of a world - the achievement `collector`. A find is taken one of six ways - run into it, jump for it, jump
 * for it only with the jumping potion, jump up onto what it lies on, touch it on the screen, catch it up - and never
 * by bending down (the decision of 2026-11-20).
 *
 * What is found is kept in the world's part of the save: `ws.found`, the numbers of the finds in `CollectDef.items`
 * (an optional field, no new version). Nothing here is random: the same world lays out the same finds every time.
 */
import type { WorldState } from '../core/save';
import { HERO_TOP } from './hero';

/**
 * The kinds of finds the worlds may lay out (a catalog like the pets'), with the picture of the book and the world it
 * lies in (`world`: the cauldron shows a recipe only once every world of its kinds is open, PLAY-26).
 */
export const COLLECT_KINDS = {
  butterfly: { icon: '🦋', color: '#c77dff', world: 'fairy', tier: 'common' },
  acorn: { icon: '🌰', color: '#d8953f', world: 'fairy', tier: 'common' },
  mushroom: { icon: '🍄', color: '#ff5f7e', world: 'fairy', tier: 'rare' },
  feather: { icon: '🪶', color: '#7fb8ff', world: 'fairy', tier: 'rare' },
  /**
   * the Enchanted Forest's (the customer's word of 2026-11-22, «А»): spruce cones and bilberries. There is no emoji of a
   * cone: its picture is drawn (`svg`, src/ui/finds.ts)
   */
  cone: { icon: '', svg: 'cone', color: '#a8683a', world: 'forest', tier: 'common' },
  berry: { icon: '🫐', color: '#5b6fd6', world: 'forest', tier: 'rare' },
  /** the sea's (the customer's word of 2026-11-23): spiral shells and coral twigs, lying on the sand by its ways */
  shell: { icon: '🐚', color: '#ff9fc4', world: 'sea', tier: 'common' },
  coral: { icon: '🪸', color: '#ff6f61', world: 'sea', tier: 'rare' },
  /**
   * the Sweet Land's (the lead's word of 2026-11-25): swirl lollipops and jelly sweets, lying on the pink ground by its
   * ways. There is no emoji of a jelly sweet: its picture is drawn (`svg`, src/ui/finds.ts)
   */
  lollipop: { icon: '🍭', color: '#ff5fa2', world: 'sweet', tier: 'common' },
  marmalade: { icon: '', svg: 'marmalade', color: '#7bd36a', world: 'sweet', tier: 'rare' },
  /**
   * the Sky Islands' (the lead's word of 2026-11-26): little clouds hanging low and bunches of balloons on their strings,
   * by the islands' ways ("stars" are not taken - a child mixes them up with the stars of the rewards)
   */
  cloudlet: { icon: '☁️', color: '#8ec5ff', world: 'sky', tier: 'common' },
  balloon: { icon: '🎈', color: '#ff4d5e', world: 'sky', tier: 'rare' },
  /**
   * the reserve's (the customer's word of 2026-12-14): only what nature has left by itself - smooth pebbles and empty
   * eggshells the chicks have hatched from
   */
  pebble: { icon: '🪨', color: '#9fb3c8', world: 'reserve', tier: 'common' },
  eggshell: { icon: '🥚', color: '#f5ead2', world: 'reserve', tier: 'rare' },
  /** the feathers of the Great Tree's bird, the hub's find of the day (src/worlds/hub/feathers.ts): the feather, golden
   * (`gold`: drawn gilded wherever its picture is shown, src/ui/finds.ts) - a child knows it for a feather */
  treefeather: { icon: '🪶', color: '#ffa31a', world: 'hub', gold: true, tier: 'rare' },
  /**
   * star dust (the cauldron made more seen, the customer's word of 2026-11-28): one into the stash for each mysterious
   * star solved (src/game/mystery-stars.ts), of the hub (`world: 'hub'`: every recipe asking it is seen from the first
   * world on); it lies nowhere - no world lays it out, so it makes no set and is never the find of a day
   */
  stardust: { icon: '✨', color: '#ffe066', world: 'hub', tier: 'special' },
  /**
   * the fruits of the garden by the Tree (part C3 of the cauldron, src/game/garden.ts): a bed a world by the roots, its
   * fruit of that world (open with it). They lie nowhere either - grown, not found (`grown`): no set, never the find of a day
   */
  fairyflower: { icon: '🌸', color: '#ff9ed2', world: 'fairy', grown: true, tier: 'common' },
  wildberry: { icon: '🍓', color: '#ff4f5e', world: 'forest', grown: true, tier: 'common' },
  seaberry: { icon: '🍇', color: '#8a6bff', world: 'sea', grown: true, tier: 'common' },
  sugarflower: { icon: '🌼', color: '#ffd24d', world: 'sweet', grown: true, tier: 'common' },
  cloudpeach: { icon: '🍑', color: '#ffb38a', world: 'sky', grown: true, tier: 'common' },
  /**
   * the special finds (PLAY-41, the customer's word of 2026-12-01): one a world, laid out by no world - each is the
   * world's find of the day on its special days (`special`, src/game/daily-find.ts), drawn by the same mesh as any find
   * of the day: no draw call more. Never a set, never grown again, never offered by the board, never paid by a resident.
   * The fern flower has no emoji: its picture is drawn (`svg`, src/ui/finds.ts)
   */
  clover: { icon: '🍀', color: '#3fbf5a', world: 'fairy', tier: 'special', special: true },
  fernflower: { icon: '', svg: 'fernflower', color: '#ff6fd0', world: 'forest', tier: 'special', special: true },
  pearl: { icon: '🦪', color: '#f3eefc', world: 'sea', tier: 'special', special: true },
  goldcandy: { icon: '🍬', color: '#ffc93a', world: 'sweet', gold: true, tier: 'special', special: true },
  kite: { icon: '🪁', color: '#ff7a3d', world: 'sky', tier: 'special', special: true },
  /** there is no emoji of a piece of amber: its picture is drawn (`svg`, src/ui/finds.ts) */
  amber: { icon: '', svg: 'amber', color: '#ffab1f', world: 'reserve', tier: 'special', special: true },
  /**
   * the dew drop of the Great Tree (PLAY-41, the customer's word of 2026-12-01: «капля особую не заменяет»): one for a day
   * on which the magic board's paid sessions played three different skills (src/game/board-finds.ts). It lies nowhere,
   * the shop does not sell it, no resident gives it; in the cauldron it stands in for any one common or rare find of a
   * recipe, never for a special one (`wild`, src/game/cauldron.ts `sourcesFor`)
   */
  dew: { icon: '💧', color: '#7fd8ff', world: 'hub', tier: 'rare', wild: true },
  /**
   * a piece of the picture of a world (PLAY-29): not a set (`set: false` - no row of the book's sets, no stars of a set,
   * no «Збирачка»), of every world that has a picture (`world: 'any'`, never an open world: no recipe, no trade asks it),
   * never in the stash and never the find of the day; its number among the world's pieces is its cell in the frame
   */
  piece: { icon: '🧩', color: '#ffb84d', world: 'any', set: false },
  /**
   * a rainbow drop up high (the customer's words of 2026-12-07 21:58: three finds up there in each world, the hub and the
   * glade, reached only in flight on bought wings, src/game/flight-wings.ts): not a set (`set: false`), never in the
   * stash, never the find of a day, never a goal of the cat's sparkles or the compass; a star each, like any find
   */
  rainbow: { icon: '🌈', color: '#ff8fd8', world: 'any', set: false, high: true },
} as const;
export type CollectKind = keyof typeof COLLECT_KINDS;

/**
 * How rare a kind is (PLAY-41, the customer's word of 2026-12-01): its price in the shop's finds (src/game/findshop.ts),
 * how often it grows again (src/game/regrow.ts), what pays it, and its frame wherever its picture is shown. A kind
 * without one (the pieces of a picture) is common.
 */
export type Tier = 'common' | 'rare' | 'special';
export const tierOf = (k: CollectKind): Tier => (COLLECT_KINDS[k] as { tier?: Tier } | undefined)?.tier ?? 'common';
/** Whether a kind is a world's special find: never laid out, the find of the day on its special days. */
export const isSpecial = (k: CollectKind): boolean => (COLLECT_KINDS[k] as { special?: boolean } | undefined)?.special === true;
/** The special find of a world, undefined - none (the hub). */
export const specialOf = (world: string): CollectKind | undefined =>
  (Object.keys(COLLECT_KINDS) as CollectKind[]).find((k) => isSpecial(k) && COLLECT_KINDS[k].world === world);
/** Whether a kind stands in for any common or rare find of a recipe (the dew drop): never a set laid out, never sold. */
export const isWild = (k: CollectKind): boolean => (COLLECT_KINDS[k] as { wild?: boolean } | undefined)?.wild === true;
/** The world's flag that its special find was taken at least once (no new version of the save): the shop sells it then. */
export const gotFlag = (k: CollectKind) => `got_${k}`;
/** The picture of a world's pieces (PLAY-29, CollectDef.picture). */
export interface Picture { readonly image: string; readonly cols: number; readonly rows: number }
/** Whether a kind makes a set (PLAY-25): every kind but the pieces of a picture. */
export const isSet = (k: CollectKind) => (COLLECT_KINDS[k] as { set?: boolean } | undefined)?.set !== false;
/** Whether a kind hangs up high, reached only in flight (the rainbow drops): not a set, not a piece of a picture. */
export const isHigh = (k: CollectKind) => (COLLECT_KINDS[k] as { high?: boolean } | undefined)?.high === true;
/** How many finds up high each place lays out (a world, the hub, the glade). */
export const HIGH_COUNT = 3;
/**
 * m over the relief, the middle of a find up high (her hands are HERO_TOP + HANDS = 1.83 m over her feet, a giant's
 * 2.75): the low ones out of every jump's reach (a giant's with the jumping potion: 5.15 m), within the hands of any wings
 * that fly (her ceiling of 4 m with wings of another world: 5.83 m); the top one out of a giant's hands under 4 m
 * (6.75 m), within hers under 6 m (7.83 m) - only the wings of the world (./collections.test.ts holds it by the physics).
 */
export const HIGH_LOW = [5.2, 5.7] as const, HIGH_TOP = [6.9, 7.6] as const;

/**
 * How a find is taken:
 * - `run` - it lies low: she walks into it;
 * - `jump` - it hangs above her reach standing, within her reach in a jump;
 * - `potion` - above the reach of a jump, even a giant's, within the reach of a jump with the jumping potion;
 * - `hop` - it lies on top of a support (a stump, a flat stone): she has to stand up there;
 * - `tap` - out of her way (on the water): a touch on the screen within TAP_R of her;
 * - `chase` - a butterfly that flies off round its place while she is near: she catches it up;
 * - `fly` - up high (a rainbow drop): within her hands only in flight on bought wings (src/game/flight-wings.ts).
 */
export type CollectWay = 'run' | 'jump' | 'potion' | 'hop' | 'tap' | 'chase' | 'fly';
export const COLLECT_WAYS: readonly CollectWay[] = ['run', 'jump', 'potion', 'hop', 'tap', 'chase', 'fly'];

/** A find of a world: where it is (`y` - the height of its middle over the ground), its kind and the way to take it. */
export interface CollectItem {
  kind: CollectKind; way: CollectWay; x: number; z: number; y: number;
  /** Finds of one flock (butterflies on a meadow): when one is taken the others fly up for a moment. */
  flock?: number;
}

/**
 * The kinds of a world's finds in their order, all its sets and its keepsakes are counted by (src/worlds/hub/keepsakes.ts):
 * what the registry knows of a world before its code is loaded (src/worlds/<id>/meta.ts). A CollectDef is one.
 */
export interface CollectKinds { readonly items: readonly { readonly kind: CollectKind }[] }

/** What a world lays out: every kind it names has exactly SET_SIZE finds. */
export interface CollectDef {
  readonly items: readonly CollectItem[];
  /**
   * The finds out in the world now, by their numbers in `items` (a world that lays them out one a day, the hub's
   * feathers); unset - all of them. A find not out is not drawn, not taken and not led to; its number stays its own,
   * so `ws.found` keeps meaning the same finds. Read every frame: keep it cheap.
   */
  shown?(ws: WorldState): readonly number[];
  /**
   * The picture its pieces (kind `piece`, PLAY-29) make: a frame of the world's story (`image`, without its extension,
   * as src/worlds/<id>/story.ts names it) cut into `cols` x `rows` cells, a piece a cell in the order of the pieces.
   * Whole, it comes alive (src/ui/picture.ts).
   */
  readonly picture?: Picture;
}

export const SET_SIZE = 6;
/** Stars for a find, and for a whole set (literals at `addStars`, as src/game/no-penalties.test.ts reads them). */
export const COLLECT_REWARD = 1;
export const SET_REWARD = 5;

/** m: how near (across) her a find is taken; her hands reach this much over her crown. */
export const TAKE_R = 1.0;
export const HANDS = 0.3;
/** m: the farthest a find on the screen is touched from. */
export const TAP_R = 6;
/** A `hop` find lies this much over the top of its support; standing on it is her feet at most STAND below its top. */
export const HOP_LIFT = 0.28;
export const STAND = 0.1;
/** A butterfly to catch: the ring it flies round (m), how near she makes it fly (m) and how fast it flies (m/s). */
export const CHASE = { ring: 6, wake: 5, speed: 4.3 } as const;

/** m: how high a jump rises at the speed `v` upwards (m/s) under the gravity `g` (src/game/player.ts). */
export const jumpApex = (v: number, g: number) => (v * v) / (2 * g);

/** m: the highest point her hands reach, her feet at `feet` and her size `scale`. */
export const handsAt = (feet: number, scale: number) => feet + HERO_TOP * scale + HANDS;

/**
 * Whether she, her feet at `hero` and of size `scale`, takes a find that is at `at` (its middle): touching is apart.
 * `floor`: the ground under her when she swims over it (floorOf) - a find lying there is in her reach as she swims by.
 */
export function reaches(way: CollectWay, at: { x: number; y: number; z: number }, hero: { x: number; y: number; z: number }, scale: number, floor?: number): boolean {
  if (way === 'tap') return false;
  if (Math.hypot(at.x - hero.x, at.z - hero.z) > TAKE_R * Math.max(1, scale)) return false;
  if (at.y < Math.min(hero.y - 0.3, floor ?? Infinity) || at.y > handsAt(hero.y, scale)) return false;
  // on a support: her feet up there too, not below its edge
  return way !== 'hop' || hero.y >= at.y - HOP_LIFT - STAND;
}

/**
 * The lowest a find is taken from under her, at (x, z): the ground when the world has her swim (WorldDef.move, the
 * test of src/game/player.ts `swimming`) - she floats over the sand, the finds lie on it; else none (her feet).
 */
export const floorOf = (g: { world: { move?: { kind: string } }; groundY(x: number, z: number): number }, x: number, z: number): number | undefined =>
  (g.world.move?.kind === 'swim' ? g.groundY(x, z) : undefined);

/** The finds found in the world, mended where read (a broken field is an empty list). */
export function foundOf(ws: WorldState): number[] {
  if (!Array.isArray(ws.found) || ws.found.some((n) => !Number.isInteger(n))) ws.found = [];
  return ws.found;
}

/** The kinds of a world's finds, in the order they first come in its list. */
export const kindsOf = (def: CollectKinds): CollectKind[] => [...new Set(def.items.map((i) => i.kind))];
/** The kinds of a world's sets: its kinds but the pieces of its picture. */
export const setKindsOf = (def: CollectKinds): CollectKind[] => kindsOf(def).filter(isSet);
/** The numbers of the finds of every set (the pieces of the picture are not one). */
export const setItems = (def: CollectDef): number[] => def.items.flatMap((it, i) => (isSet(it.kind) ? [i] : []));

/** The numbers of the finds of a kind. */
export const itemsOf = (def: CollectKinds, kind: CollectKind): number[] =>
  def.items.flatMap((it, i) => (it.kind === kind ? [i] : []));

/** A set is whole when every find of its kind is found. */
export const setDone = (def: CollectKinds, kind: CollectKind, found: readonly number[]) => itemsOf(def, kind).every((i) => found.includes(i));

/** The numbers of a world's pieces of its picture, in the order of their cells. */
export const piecesOf = (def: CollectDef): number[] => itemsOf(def, 'piece');
/** Whether the picture is whole: every piece found (false for a world without one). */
export const pictureDone = (def: CollectDef, found: readonly number[]) => {
  const ids = piecesOf(def);
  return ids.length > 0 && ids.every((i) => found.includes(i));
};

/**
 * The easel of a world (PLAY-29, the customer's word of 2026-11-26): the pieces found are not laid in the picture by
 * themselves - she sets each on its cell of the easel's frame. A cell set is the world's flag `pic_<cell>` (no new
 * version of the save); the picture is whole when every cell is set, and then the world's flag EASEL_ITEM is set too
 * (the done mark of the easel in the world's description, src/game/describe.ts).
 */
export const cellFlag = (cell: number) => `pic_${cell}`;
export const EASEL_ITEM = 'easel';
/** The cells of the picture she has set (in the order of the cells). */
export const setCells = (def: CollectDef, flags: Readonly<Record<string, boolean>>): number[] =>
  piecesOf(def).flatMap((_, cell) => (flags[cellFlag(cell)] === true ? [cell] : []));
/** The cells whose piece is found but not set yet: the pieces lying by the easel. */
export const looseCells = (def: CollectDef, found: readonly number[], flags: Readonly<Record<string, boolean>>): number[] =>
  piecesOf(def).flatMap((id, cell) => (found.includes(id) && flags[cellFlag(cell)] !== true ? [cell] : []));
/** Whether the picture is set whole on the easel: every cell (false for a world without one). */
export const pictureSet = (def: CollectDef, flags: Readonly<Record<string, boolean>>) => {
  const n = piecesOf(def).length;
  return n > 0 && setCells(def, flags).length === n;
};

/**
 * The hints to the easel (PLAY-29, the customer's word of 2026-11-27: «да, делаем все три» - the easel was hard to find).
 * EASEL_LED: the world's flag that the cat's sparkles led her to the easel after her first piece - once a world.
 */
export const EASEL_LED = 'easel_led';
/** The sign over the easel: none once the picture is set, flickering while found pieces lie by it, steady otherwise. */
export const easelSign = (def: CollectDef, found: readonly number[], flags: Readonly<Record<string, boolean>>): 'off' | 'on' | 'flicker' =>
  pictureSet(def, flags) ? 'off' : looseCells(def, found, flags).length > 0 ? 'flicker' : 'on';
/** The easel is a goal of the cat's sparkles: every piece found, the picture not set. */
export const easelWaits = (def: CollectDef, found: readonly number[], flags: Readonly<Record<string, boolean>>) =>
  pictureDone(def, found) && !pictureSet(def, flags);
/** The pieces found of the world's picture. */
export const piecesFound = (def: CollectDef, found: readonly number[]) => piecesOf(def).filter((i) => found.includes(i)).length;
/** A piece was just found, the world's first, and the sparkles have not led her to the easel in this world yet. */
export const leadsToEasel = (def: CollectDef, before: number, found: readonly number[], flags: Readonly<Record<string, boolean>>) =>
  before === 0 && piecesFound(def, found) > 0 && flags[EASEL_LED] !== true;

/**
 * What is wrong with a world's finds: each kind of a set has SET_SIZE of them, the pieces as many as the cells of its
 * picture; every find of a known kind and way.
 */
export function collectProblems(def: CollectDef): string[] {
  const out: string[] = [];
  for (const [i, it] of def.items.entries()) {
    if (!(it.kind in COLLECT_KINDS)) out.push(`find ${i}: the kind "${it.kind}" is not in COLLECT_KINDS`);
    if (!COLLECT_WAYS.includes(it.way)) out.push(`find ${i}: the way "${it.way}" is not one of the seven`);
    if (isHigh(it.kind) !== (it.way === 'fly')) out.push(`find ${i}: "${it.kind}" taken by "${it.way}" - the finds up high and only they are taken in flight`);
    if (isSpecial(it.kind)) out.push(`find ${i}: "${it.kind}" is a special find - the find of the day, never laid out`);
  }
  for (const k of setKindsOf(def)) {
    const n = itemsOf(def, k).length;
    if (n !== SET_SIZE) out.push(`the set "${k}" has ${n} finds, not ${SET_SIZE}`);
  }
  const high = def.items.filter((it) => isHigh(it.kind));
  if (high.length) {
    const low = high.filter((it) => it.y >= HIGH_LOW[0] && it.y <= HIGH_LOW[1]).length, top = high.filter((it) => it.y >= HIGH_TOP[0] && it.y <= HIGH_TOP[1]).length;
    if (high.length !== HIGH_COUNT || low !== HIGH_COUNT - 1 || top !== 1) out.push(`the finds up high: ${high.length}, ${low} low (${HIGH_LOW.join('-')} m) and ${top} at the top (${HIGH_TOP.join('-')} m) - ${HIGH_COUNT - 1} low and one at the top expected`);
  }
  const pieces = piecesOf(def).length, cells = def.picture ? def.picture.cols * def.picture.rows : 0;
  if (pieces !== cells) out.push(`the picture has ${cells} cells and ${pieces} pieces`);
  return out;
}
