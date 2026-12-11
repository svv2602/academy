/**
 * The heroine's wardrobe (step 1б, the customer 2026-12-10): the pattern of her dress and the pair of shoes she wears,
 * with their colour. The model is one mesh with one texture (TECH-14): src/game/hero.ts re-paints its texels by the map
 * of zones (tools/hero/zones.mjs, ./hero-zones.json) - the dress by a pattern at each texel's point of the body, the
 * shoes (and the socks, for the boots) in one colour, keeping each texel's shading.
 *
 * Nothing here is sold: a pattern or a pair is given (the wardrobe at home, the residents of the worlds, the finds -
 * step 1в) and kept for ever in `wardrobe.owned`. The plain dress and the shoes she always had are hers from the start.
 * The colours stay free: the dress takes `save.dress` as always, the shoes any colour of the dress palette.
 */
import type { Save, WardrobeSave } from '../core/save';

/** The patterns of the dress; `plain` is the dress as it always was. */
export const PATTERNS = ['plain', 'dots', 'flowers', 'stripes', 'waves', 'candy', 'starry', 'rainbow'] as const;
export type PatternId = (typeof PATTERNS)[number];
/** The pairs of shoes; `shoes` are the ones she always had. */
export const SHOES = ['shoes', 'bow', 'boots', 'winged'] as const;
export type ShoesId = (typeof SHOES)[number];
/**
 * The dresses and the hairdos of the new heroine (?hero=new; tools/hero/parts.json names them, her model holds each as
 * a part: src/game/hero.ts partsOf). `cut-own` and `hair-own` are the dress and the ponytail she came in; the others
 * are sold in the shop (stage E, the lead 2026-12-11) and kept in `wardrobe.owned` like a pattern. The old heroine
 * wears none of them.
 */
export const DRESSES = ['cut-own', 'cut-lavender', 'cut-mint', 'cut-peach', 'cut-blue', 'cut-yellow', 'cut-pink', 'cut-vyshyvanka'] as const;
export type CutId = (typeof DRESSES)[number];
export const HAIRDOS = ['hair-own', 'hair-ponytail', 'hair-braids', 'hair-bob-daisy', 'hair-curls', 'hair-buns', 'hair-chestnut-bob'] as const;
export type HairdoId = (typeof HAIRDOS)[number];
/** What is hers without being given. */
const FREE: readonly string[] = ['plain', 'shoes', 'cut-own', 'hair-own'];
/** Whether the game shows the new heroine (?hero=new, step A of her replacement): her dresses and hairdos with her. */
export function heroNew(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('hero') === 'new';
}
/**
 * The new heroine's dresses and hairdos in the shop (the lead 2026-12-11, the plan of the shop and gifts, part 1): their
 * prices in stars, by steps. Not here: her own (free) and WEAR_TRADE.
 */
export const WEAR_PRICE: Readonly<Partial<Record<CutId | HairdoId, number>>> = {
  'cut-lavender': 20, 'cut-mint': 20, 'cut-peach': 25, 'cut-blue': 25, 'cut-pink': 30, 'cut-yellow': 35,
  'hair-ponytail': 15, 'hair-braids': 20, 'hair-chestnut-bob': 20, 'hair-bob-daisy': 25, 'hair-curls': 30,
};
/** Never sold: a resident of the first world gives them for a trade (its TRADES), "від жителя" in the shop. */
export const WEAR_TRADE: readonly (CutId | HairdoId)[] = ['cut-vyshyvanka', 'hair-buns'];
/** Whether `id` is a dress or a hairdo of the new heroine. */
export const isHerWear = (id: unknown): id is CutId | HairdoId => isCut(id) || isHairdo(id);

/** What she wears as the save holds it: a pattern or pair she does not have (or of a later version) is the plain one. */
export interface Outfit {
  pattern: PatternId;
  shoes: ShoesId;
  /** The colour of the shoes, `#rrggbb`; null - as modelled (white). */
  shoeColor: string | null;
  /** The new heroine's dress and hairdo (DRESSES, HAIRDOS). */
  cut: CutId;
  hairdo: HairdoId;
  /** Their colour from the palette, `#rrggbb`; null - their own (always for one of TINTLESS). */
  cutColor: string | null;
  hairColor: string | null;
}

const HEX = /^#[0-9a-f]{6}$/i;
const isPattern = (id: unknown): id is PatternId => (PATTERNS as readonly unknown[]).includes(id);
const isShoes = (id: unknown): id is ShoesId => (SHOES as readonly unknown[]).includes(id);
const isCut = (id: unknown): id is CutId => (DRESSES as readonly unknown[]).includes(id);
const isHairdo = (id: unknown): id is HairdoId => (HAIRDOS as readonly unknown[]).includes(id);
/** Anything the wardrobe holds: a pattern, a pair of shoes, a dress, a hairdo or a season thing of the new heroine. */
const isWear = (id: unknown) => isPattern(id) || isShoes(id) || isCut(id) || isHairdo(id) || isSeasonWear(id);

/** The wardrobe a save holds, for this version (1); null for a wardrobe of a later version (neither read nor written). */
function ours(s: Pick<Save, 'wardrobe'>): WardrobeSave | null {
  const w = s.wardrobe;
  return w && w.v === 1 ? w : w ? null : { v: 1 };
}

/** Whether she has the pattern or the pair (given, or free). */
export function hasWear(s: Pick<Save, 'wardrobe'>, id: string): boolean {
  return FREE.includes(id) || (ours(s)?.owned ?? []).includes(id);
}

/** What she wears now. */
export function outfitOf(s: Pick<Save, 'wardrobe'>): Outfit {
  const w = ours(s);
  const pattern = isPattern(w?.dress) && hasWear(s, w.dress) ? w.dress : 'plain';
  const shoes = isShoes(w?.shoes) && hasWear(s, w.shoes) ? w.shoes : 'shoes';
  const shoeColor = typeof w?.shoeColor === 'string' && HEX.test(w.shoeColor) ? w.shoeColor.toLowerCase() : null;
  const cut = w && isCut(w.cut) && hasWear(s, w.cut) ? w.cut : 'cut-own';
  const hairdo = w && isHairdo(w.hairdo) && hasWear(s, w.hairdo) ? w.hairdo : 'hair-own';
  const hex = (c: unknown) => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : null);
  const cutColor = TINTLESS.includes(cut) ? null : hex(w?.cutColor);
  return { pattern, shoes, shoeColor, cut, hairdo, cutColor, hairColor: hex(w?.hairColor) };
}

/** Writes a change into the save's wardrobe; false (nothing written) for a wardrobe of a later version. */
function write(s: Pick<Save, 'wardrobe'>, change: Partial<WardrobeSave>): boolean {
  const w = ours(s);
  if (!w) return false;
  s.wardrobe = { ...w, ...change, v: 1 };
  return true;
}

/** Puts on a pattern, a pair, a dress or a hairdo she has; false for one she does not have. */
export function wear(s: Save, id: string): boolean {
  if (!hasWear(s, id)) return false;
  if (isPattern(id)) return write(s, { dress: id });
  if (isShoes(id)) return write(s, { shoes: id });
  if (isCut(id)) return outfitOf(s).cut === id || put(s, { cut: id }, 'cutColor');
  if (isHairdo(id)) return outfitOf(s).hairdo === id || put(s, { hairdo: id }, 'hairColor');
  return false;
}
/** Writes a change and puts a colour away (another dress or hairdo comes in its own). */
function put(s: Save, change: Partial<WardrobeSave>, color: 'cutColor' | 'hairColor'): boolean {
  const w = ours(s);
  if (!w) return false;
  const { [color]: _, ...rest } = w;
  s.wardrobe = { ...rest, ...change, v: 1 };
  return true;
}

/** Never re-painted: the embroidery is its own colours. */
export const TINTLESS: readonly CutId[] = ['cut-vyshyvanka'];
/**
 * The colour of the dress or the hairdo she wears (`#rrggbb` of the palette), or null for its own; false for a wardrobe
 * of a later version, a bad colour, or a dress of TINTLESS.
 */
export function setWearColor(s: Save, slot: 'cut' | 'hair', color: string | null): boolean {
  if (color !== null && !HEX.test(color)) return false;
  if (slot === 'cut' && color !== null && TINTLESS.includes(outfitOf(s).cut)) return false;
  const key = slot === 'cut' ? 'cutColor' : 'hairColor', w = ours(s);
  if (!w) return false;
  const { [key]: _, ...rest } = w;
  s.wardrobe = color === null ? { ...rest, v: 1 } : { ...rest, v: 1, [key]: color.toLowerCase() };
  return true;
}

/** The colour of the shoes (`#rrggbb`), or null for the white they were made in. */
export function setShoeColor(s: Save, color: string | null): boolean {
  if (color !== null && !HEX.test(color)) return false;
  const w = ours(s);
  if (!w) return false;
  const { shoeColor: _, ...rest } = w;
  s.wardrobe = color === null ? { ...rest, v: 1 } : { ...rest, v: 1, shoeColor: color.toLowerCase() };
  return true;
}

/** Gives a pattern, a pair, a dress or a hairdo (kept for ever); false when it is already hers or unknown. */
export function giveWear(s: Save, id: string): boolean {
  if (!isWear(id) || hasWear(s, id)) return false;
  return write(s, { owned: [...(ours(s)?.owned ?? []), id] });
}

// ---- where the things come from (step 1в, the plan the customer took 2026-12-10: «Да, так»): the wardrobe at home ----

/** The dress each world gives once it is passed (its artifact restored: `worlds.<id>.final`). */
export const WORLD_DRESS: Readonly<Record<string, PatternId>> = { fairy: 'flowers', forest: 'stripes', sea: 'waves', sweet: 'candy', sky: 'starry' };
/** The finds found (all worlds' `found`) the shoes with a bow come for. */
export const BOW_FINDS = 10;
/** The golden stars solved (`wardrobe.gold`, counted from step 1в on) the winged shoes come for (the lead 2026-12-10: 3). */
export const WINGED_GOLD = 3;

type Rights = Pick<Save, 'wardrobe' | 'worlds'>;
/**
 * What her progress has earned, in the order it is given: the dots with the wardrobe itself, a world's dress for the
 * world passed, the rainbow for all five, the bow for BOW_FINDS finds, the rubber boots for the first crop of the glade,
 * the winged shoes for WINGED_GOLD golden stars. Nothing before the wardrobe stands at home (`wardrobe.closet`).
 */
export function earned(s: Rights): string[] {
  const w = ours(s);
  if (!w?.closet) return [];
  const worlds = s.worlds ?? {}, passed = (id: string) => worlds[id]?.final === true;
  const out: string[] = ['dots', ...Object.keys(WORLD_DRESS).filter(passed).map((id) => WORLD_DRESS[id])];
  if (Object.keys(WORLD_DRESS).every(passed)) out.push('rainbow');
  const finds = Object.values(worlds).reduce((n, ws) => n + (Array.isArray(ws?.found) ? ws.found.length : 0), 0);
  if (finds >= BOW_FINDS) out.push('bow');
  const first = (worlds.glade as { first?: unknown } | undefined)?.first;
  if (first && typeof first === 'object' && Object.keys(first).length > 0) out.push('boots');
  if ((w.gold ?? 0) >= WINGED_GOLD) out.push('winged');
  return out;
}

/**
 * Gives what is earned and not hers yet; returns the ids given. `quiet` (the wardrobe just put up: what came before it
 * lies in it without a word) - not kept as news; else they are added to `wardrobe.news`, the cat's word at the glade.
 */
export function grantEarned(s: Save, quiet = false): string[] {
  const given = earned(s).filter((id) => giveWear(s, id));
  if (given.length && !quiet) write(s, { news: [...(ours(s)?.news ?? []), ...given] });
  return given;
}

/** The wardrobe is put up at home (the first one): from now on things come into it. False if it was already. */
export function putCloset(s: Save): boolean {
  if (ours(s)?.closet) return false;
  return write(s, { closet: true });
}

/** A golden star solved (src/game/mystery-stars.ts): one more towards the winged shoes. */
export function countGold(s: Save): void {
  write(s, { gold: (ours(s)?.gold ?? 0) + 1 });
}

/** The news the cat tells at the glade, taken: 'dress' if a dress came among them, 'shoes' if only shoes, null - none. */
export function takeNews(s: Save): 'dress' | 'shoes' | null {
  const news = ours(s)?.news ?? [];
  if (!news.length) return null;
  const w = ours(s)!;
  const { news: _, ...rest } = w;
  s.wardrobe = { ...rest, v: 1 };
  return news.some(isPattern) ? 'dress' : 'shoes';
}

// ---- the cut of a dress (the customer 2026-12-10: «рюшики, каемочки, форма рукава»): each pattern its own ----

/** A trim round the dress's edges (the hem, the neckline, the armholes): the map's rings of the edge. */
export type Trim = 'sailor' | 'lace';
/** The sleeves: the model's short ones puffed up, or long ones to the wrists; both in the dress's pattern. */
export type Sleeves = 'puff' | 'long';
export interface Cut { trim?: Trim; sleeves?: Sleeves }
/**
 * The cut of each dress, by the customer's set (2026-12-10): the sea one a sailor's trim, the candy one a lace edge, the
 * starry one puffed sleeves, the striped one long sleeves, the rainbow one puffed sleeves (and a frill, later); the dots
 * a collar and the flowers a frill come with the frills' step. The plain dress is as it always was.
 */
export const CUTS: Readonly<Partial<Record<PatternId, Cut>>> = {
  waves: { trim: 'sailor' }, candy: { trim: 'lace' }, starry: { sleeves: 'puff' }, stripes: { sleeves: 'long' }, rainbow: { sleeves: 'puff' },
};
export const cutOf = (id: PatternId): Cut => CUTS[id] ?? {};

const NAVY = '#1f3a8a', LACE = '#fff4e4';
const LACE_SCALLOPS = 6, LACE_WIDTH = 0.12 / LACE_SCALLOPS / 0.006;   // a scallop's width in rings (./hero-zones.json)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/**
 * The colour of a trim at a texel `ring` rings from the dress's edge (0 at the edge; ./hero-zones.json `ring` wide) and
 * `round` along it (parts of the period); null - not the trim there (the dress's pattern).
 */
export function trimAt(trim: Trim, ring: number, round: number): Paint | null {
  if (trim === 'sailor') {               // a navy band with a white line in it
    if (ring <= 1 || ring === 3) return { color: NAVY, light: 0 };
    return ring === 2 ? { color: WHITE, light: 0.02 } : null;
  }
  // lace: a warm white band, three rings deep, its inner edge in round scallops (LACE_SCALLOPS a period, 2 cm each) with
  // a round hole in each; the rings are whole, so the edge is smoothed by `cover` (the part of the texel's ring inside
  // the lace, its middle measured), not stepped
  const x = (frac(round * LACE_SCALLOPS) - 0.5) * LACE_WIDTH, c = ring + 0.5;   // ring units
  const top = 1.1 + 1.9 * Math.sqrt(Math.max(0, 1 - (x / 1.6) ** 2));           // 1.1 between scallops, 3 at a middle
  const hole = Math.hypot(x, c - 1.5);
  const cover = clamp01(top - ring) * clamp01((hole - 0.3) / 0.25);
  return cover > 0 ? { color: LACE, light: 0.02, cover } : null;
}

/** The long sleeves' white cuff: from CUFF_FROM of the arm's "height" (./hero-zones.json: the way from the shoulder
 * joint plus ARM_FROM 0.2; the wrist at about 0.445) to the hand. */
export const CUFF_FROM = 0.433;

/**
 * The colour of a sleeve's or an arm's texel at its point of the arm (`h` the way from the shoulder, `round` round the
 * arm): the dress's pattern on it, a long sleeve's cuff white; the rainbow's sleeves take the violet of its top.
 */
export function sleeveAt(id: PatternId, p: BodyPoint, base: string): Paint {
  if (cutOf(id).sleeves === 'long' && p.h >= CUFF_FROM) return { color: WHITE, light: 0.02 };
  if (id === 'rainbow') return { color: hslHex(0.8, 0.85, 0.66), light: 0 };
  return patternAt(id, p, base);
}

// ---- the patterns: the colour of a texel of the dress at its point of the body ----

/** A point of the body: `h` its height (model units, the model is 1.2 tall), `round` its way round the body in parts of
 * the period of the map (0..1, ./hero-zones.json `period`, 0.12). */
export interface BodyPoint { h: number; round: number }
/** The colour of a texel: `color` `#rrggbb`, `light` added to its lightness; `cover` (a trim's) the part of it over
 * the pattern under it, 1 when not given. */
export interface Paint { color: string; light: number; cover?: number }

const frac = (v: number) => v - Math.floor(v);
const WHITE = '#ffffff', GOLD = '#ffd54f', NIGHT = '#24306e';
/** Inside a five-pointed star of radius r centred at the cell's middle (x, y in -0.5..0.5). */
function inStar(x: number, y: number, r: number): boolean {
  const a = Math.atan2(y, x), d = Math.hypot(x, y);
  return d < r * (0.45 + 0.55 * Math.abs(Math.cos(2.5 * a)) ** 6);
}
/** The height of the skirt the rainbow runs over, from the hem up (model units). */
const RAINBOW = [0.4, 0.75] as const;
/** HSL (h in 0..1) to `#rrggbb`. */
function hslHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/**
 * The colour of the dress at a point for the pattern, the dress's own colour `base`. A cell of a pattern is a whole part
 * of the period round the body (so the seam at her back meets itself) by a height of the same order.
 */
export function patternAt(id: PatternId, p: BodyPoint, base: string): Paint {
  const u = p.round;
  switch (id) {
    case 'dots': {                       // white dots, 4 to the period round, 3 cm up
      const x = frac(u * 4) - 0.5, y = frac(p.h / 0.03) - 0.5;
      return { color: Math.hypot(x, y) < 0.24 ? WHITE : base, light: 0 };
    }
    case 'flowers': {                    // white five-petal flowers with a yellow heart, 3 to the period, 4 cm up
      const x = frac(u * 3) - 0.5, y = frac(p.h / 0.04) - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x);
      if (r < 0.08) return { color: GOLD, light: 0 };
      return { color: r < 0.3 * (0.55 + 0.45 * Math.abs(Math.cos(2.5 * a))) ? WHITE : base, light: 0 };
    }
    case 'stripes': return { color: frac(p.h / 0.04) < 0.5 ? WHITE : base, light: 0 };
    case 'waves': {                      // white waves round the skirt
      const w = p.h + 0.006 * Math.sin(u * 8 * Math.PI);
      return { color: frac(w / 0.035) < 0.35 ? '#e8fbff' : base, light: 0 };
    }
    case 'candy': return { color: frac(u * 4 + p.h / 0.03) < 0.5 ? WHITE : base, light: 0 };   // a candy's slanting stripe
    case 'starry': {                      // gold stars on a night sky
      const x = frac(u * 2) - 0.5, y = frac(p.h / 0.06) - 0.5;
      return inStar(x, y, 0.34) ? { color: GOLD, light: 0.04 } : { color: NIGHT, light: 0 };
    }
    case 'rainbow': {                    // red at the hem to violet at the chest
      const t = Math.min(1, Math.max(0, (p.h - RAINBOW[0]) / (RAINBOW[1] - RAINBOW[0])));
      return { color: hslHex(t * 0.8, 0.85, 0.66), light: 0 };
    }
    default: return { color: base, light: 0 };
  }
}

// ---- her season wear (?hero=new, the customer 2026-12-11: «да, зима и осень сейчас, первый набор от родителей»;
// src/game/hero-season.ts glues it on) ----

/** The seasons of the year (the same as src/game/season.ts of the seasons' stream). */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
/** The season things, by the season they are worn in. */
export const SEASON_WEAR = {
  winter: ['season-hat', 'season-scarf', 'season-mittens', 'season-boots', 'season-jacket'],
  autumn: ['season-raincoat', 'season-wellies', 'season-umbrella'],
} as const;
export type SeasonWearId = (typeof SEASON_WEAR)['winter'][number] | (typeof SEASON_WEAR)['autumn'][number];
export const isSeasonWear = (id: unknown): id is SeasonWearId =>
  (SEASON_WEAR.winter as readonly unknown[]).includes(id) || (SEASON_WEAR.autumn as readonly unknown[]).includes(id);
/** The first set, from her parents (§8 of the seasons' story; the customer 2026-12-11: «цены сезонных вещей - ок»). */
export const FIRST_SET: Readonly<Record<'winter' | 'autumn', readonly SeasonWearId[]>> = {
  winter: ['season-hat', 'season-scarf', 'season-boots'],
  autumn: ['season-raincoat'],
};
/** The season things sold in the shop, stars (the customer 2026-12-11: «цены сезонных вещей - ок»); the rest are gifts. */
export const SEASON_PRICE: Readonly<Partial<Record<SeasonWearId, number>>> = {
  'season-jacket': 30, 'season-mittens': 15, 'season-wellies': 20, 'season-umbrella': 20,
};

/**
 * What she wears in a place of `season`: her things of that season but those taken off in the shop (`wardrobe.off`);
 * none in spring, in summer or with no season. Reads the save only.
 */
export function seasonWear(s: Pick<Save, 'wardrobe'>, season: Season | null): SeasonWearId[] {
  if (season !== 'winter' && season !== 'autumn') return [];
  const off = ours(s)?.off ?? [];
  return SEASON_WEAR[season].filter((id) => hasWear(s, id) && !off.includes(id));
}

/** Gives the first set of `season` (the things of it she has not yet); returns what was given - nothing a second time. */
export function giveFirstSet(s: Save, season: 'winter' | 'autumn'): SeasonWearId[] {
  return FIRST_SET[season].filter((id) => giveWear(s, id));
}

/** Takes a season thing off (`on` false) or puts it back on; false for one she does not have. */
export function wearSeason(s: Save, id: string, on: boolean): boolean {
  if (!isSeasonWear(id) || !hasWear(s, id)) return false;
  const off = (ours(s)?.off ?? []).filter((x) => x !== id);
  if (!on) off.push(id);
  const w = ours(s);
  if (!w) return false;
  const { off: _, ...rest } = w;
  s.wardrobe = off.length ? { ...rest, v: 1, off } : { ...rest, v: 1 };
  return true;
}

/** The season of the place she stands in, as the seasons' code last told it (`wearPlaceSeason`); null - none told. */
let placeNow: Season | null = null;
/** What puts the season things on her (bindSeasonWear): the game's save and her model. */
let seasonPut: ((things: readonly SeasonWearId[]) => Promise<unknown>) | null = null;
let seasonSave: Pick<Save, 'wardrobe'> | null = null;

/**
 * Binds the season wear to the game (src/main.ts, once her model is made): `put` puts the things on her model
 * (src/game/hero.ts wearSeason, by their names without `season-`). The old heroine binds nothing.
 */
export function bindSeasonWear(save: Pick<Save, 'wardrobe'>, put: (things: readonly string[]) => Promise<unknown>): void {
  seasonSave = save;
  seasonPut = (ids) => put(ids.map((id) => id.slice('season-'.length)));
}

/**
 * The season of the place where she is now (a world - the season it was entered in, the hub and the glade - the real
 * one): the seasons' code calls it on entering and leaving (its placeSeason). She puts on what she wears in it
 * (`seasonWear`); the model of the things is brought on the first winter or autumn - without network, none. Never rejects.
 */
export async function wearPlaceSeason(season: Season | null): Promise<void> {
  placeNow = season;
  await putSeason();
}
/** The season of her place now (`wearPlaceSeason`). */
export const placeSeasonNow = (): Season | null => placeNow;
/** Puts on her what the save holds for the season of her place (after a change in the shop), or `things` (one tried on). */
export async function putSeason(things?: readonly SeasonWearId[]): Promise<void> {
  if (!seasonPut || !seasonSave || !heroNew()) return;
  try { await seasonPut(things ?? seasonWear(seasonSave, placeNow)); } catch { /* without the model: none */ }
}
