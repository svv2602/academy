/**
 * The heroine's wardrobe (step 1б, the customer 2026-12-10): the pattern of her dress and the pair of shoes she wears,
 * with their colour. The patterns were painted on the heroine before her (until 2026-12-12); hers has her own dresses
 * (`DRESSES`), and the patterns leave with the gifts of the worlds given as her dresses (the customer 2026-12-12).
 *
 * Nothing here is sold: a pattern or a pair is given (the wardrobe at home, the residents of the worlds, the finds -
 * step 1в) and kept for ever in `wardrobe.owned`. The plain dress and the shoes she always had are hers from the start.
 * The colours stay free: the dress takes `save.dress` as always, the shoes any colour of the dress palette.
 */
import type { Save, WardrobeSave } from '../core/save';
import type { Season } from './season';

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
/**
 * Whether the game shows the new heroine: always, since she is the only one (the customer, 2026-12-12: the game begins
 * anew with her). Kept as a function for the places that asked it while she was behind ?hero=new; they go one by one.
 */
export function heroNew(_search?: string): boolean {
  return true;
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

// ---- her season wear (?hero=new, the customer 2026-12-11: «да, зима и осень сейчас, первый набор от родителей»;
// src/game/hero-season.ts glues it on) ----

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
  if (!seasonPut || !seasonSave) return;
  try { await seasonPut(things ?? seasonWear(seasonSave, placeNow)); } catch { /* without the model: none */ }
}
