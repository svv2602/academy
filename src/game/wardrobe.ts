/**
 * The heroine's wardrobe (step 1б, the customer 2026-12-10): her dress and hairdo, the pair of shoes she wears, their
 * colours. The worlds give her dresses (`WORLD_DRESS`; the customer 2026-12-12: «миры дарят её готовые платья вместо
 * узоров» - the patterns of the heroine before her are gone), the shop sells her hairdos, a resident trades the
 * embroidered dress and the buns; the shoes come from her progress (step 1в). Everything given is kept for ever in
 * `wardrobe.owned`; her own dress and hair and the shoes she always had are hers from the start.
 */
import type { Save, WardrobeSave } from '../core/save';
import type { Season } from './season';
import { HAT_RIVALS } from './hat-rivals';

/** The pairs of shoes; `shoes` are the ones she always had. */
export const SHOES = ['shoes', 'bow', 'winged'] as const;
/**
 * The rubber boots of an older build are gone (the customer 2026-12-14: «нет» to the boots, «Убрать совсем»): a save that
 * has them keeps the id as it was (`owned`, `shoes`, `news`), but they are not a pair any more - she wears the plain shoes,
 * the shop has no tile for them and the cat tells nothing of them.
 */
export const GONE_SHOES = ['boots'] as const;
export type ShoesId = (typeof SHOES)[number];
/**
 * Her dresses and hairdos (tools/hero/parts.json names them, her model holds each as a part: src/game/hero.ts partsOf).
 * `cut-own` and `hair-own` are the dress and the ponytail she came in; the other dresses are the worlds' gifts
 * (`WORLD_DRESS`) and the trade's (`WEAR_TRADE`), the other hairdos sold in the shop (`WEAR_PRICE`).
 */
// (in the order of the worlds' road, the lead 2026-12-12: hers, the fairies', the forest's, the sea's, the Sweet Land's, the sky's,
// the one of all five, the trade's; the parts of her model are found by name, not by this order)
export const DRESSES = ['cut-own', 'cut-pink', 'cut-mint', 'cut-blue', 'cut-peach', 'cut-lavender', 'cut-yellow', 'cut-vyshyvanka'] as const;
export type CutId = (typeof DRESSES)[number];
export const HAIRDOS = ['hair-own', 'hair-ponytail', 'hair-braids', 'hair-bob-daisy', 'hair-curls', 'hair-buns', 'hair-chestnut-bob'] as const;
export type HairdoId = (typeof HAIRDOS)[number];
/** What is hers without being given. */
const FREE: readonly string[] = ['shoes', 'cut-own', 'hair-own'];
/**
 * Her hairdos in the shop (the lead 2026-12-11, the plan of the shop and gifts, part 1): their prices in stars, by
 * steps. Not here: her own (free), the dresses (the worlds' gifts, WORLD_DRESS) and WEAR_TRADE.
 */
export const WEAR_PRICE: Readonly<Partial<Record<CutId | HairdoId, number>>> = {
  'hair-ponytail': 15, 'hair-braids': 20, 'hair-chestnut-bob': 20, 'hair-bob-daisy': 25, 'hair-curls': 30,
};
/** Never sold: a resident of the first world gives them for a trade (its TRADES), "від жителя" in the shop. */
export const WEAR_TRADE: readonly (CutId | HairdoId)[] = ['cut-vyshyvanka', 'hair-buns'];
/** Whether `id` is a dress or a hairdo of hers. */
export const isHerWear = (id: unknown): id is CutId | HairdoId => isCut(id) || isHairdo(id);

/** What she wears as the save holds it: a thing she does not have (or of a later version) is her own one. */
export interface Outfit {
  shoes: ShoesId;
  /** The colour of the shoes, `#rrggbb`; null - as modelled (white). */
  shoeColor: string | null;
  /** Her dress and hairdo (DRESSES, HAIRDOS). */
  cut: CutId;
  hairdo: HairdoId;
  /** Their colour from the palette, `#rrggbb`; null - their own (always for one of TINTLESS). */
  cutColor: string | null;
  hairColor: string | null;
}

const HEX = /^#[0-9a-f]{6}$/i;
const isShoes = (id: unknown): id is ShoesId => (SHOES as readonly unknown[]).includes(id);
const isCut = (id: unknown): id is CutId => (DRESSES as readonly unknown[]).includes(id);
const isHairdo = (id: unknown): id is HairdoId => (HAIRDOS as readonly unknown[]).includes(id);
/** Anything the wardrobe holds: a pair of shoes, a dress, a hairdo or a season thing. */
const isWear = (id: unknown) => isShoes(id) || isCut(id) || isHairdo(id) || isSeasonWear(id);

/** The wardrobe a save holds, for this version (1); null for a wardrobe of a later version (neither read nor written). */
function ours(s: Pick<Save, 'wardrobe'>): WardrobeSave | null {
  const w = s.wardrobe;
  return w && w.v === 1 ? w : w ? null : { v: 1 };
}

/** Whether she has the thing (given, or free). */
export function hasWear(s: Pick<Save, 'wardrobe'>, id: string): boolean {
  return FREE.includes(id) || (ours(s)?.owned ?? []).includes(id);
}

/** What she wears now. */
export function outfitOf(s: Pick<Save, 'wardrobe'>): Outfit {
  const w = ours(s);
  const shoes = isShoes(w?.shoes) && hasWear(s, w.shoes) ? w.shoes : 'shoes';
  const shoeColor = typeof w?.shoeColor === 'string' && HEX.test(w.shoeColor) ? w.shoeColor.toLowerCase() : null;
  const cut = w && isCut(w.cut) && hasWear(s, w.cut) ? w.cut : 'cut-own';
  const hairdo = w && isHairdo(w.hairdo) && hasWear(s, w.hairdo) ? w.hairdo : 'hair-own';
  const hex = (c: unknown) => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : null);
  const cutColor = TINTLESS.includes(cut) ? null : hex(w?.cutColor);
  return { shoes, shoeColor, cut, hairdo, cutColor, hairColor: hex(w?.hairColor) };
}

/** Writes a change into the save's wardrobe; false (nothing written) for a wardrobe of a later version. */
function write(s: Pick<Save, 'wardrobe'>, change: Partial<WardrobeSave>): boolean {
  const w = ours(s);
  if (!w) return false;
  s.wardrobe = { ...w, ...change, v: 1 };
  return true;
}

/** Puts on a pair, a dress or a hairdo she has; false for one she does not have. */
export function wear(s: Save, id: string): boolean {
  if (!hasWear(s, id)) return false;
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
export function setWearColor(s: Pick<Save, 'wardrobe'>, slot: 'cut' | 'hair', color: string | null): boolean {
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

/** Gives a pair, a dress, a hairdo or a season thing (kept for ever); false when it is already hers or unknown. */
export function giveWear(s: Save, id: string): boolean {
  if (!isWear(id) || hasWear(s, id)) return false;
  return write(s, { owned: [...(ours(s)?.owned ?? []), id] });
}

// ---- where the things come from (step 1в, the plan the customer took 2026-12-10: «Да, так»): the wardrobe at home ----

/**
 * The dress of hers each world gives once it is passed (its artifact restored: `worlds.<id>.final`; the customer
 * 2026-12-12), and ALL_WORLDS_DRESS for all five. Never sold: the shop shows them as the worlds' gifts.
 */
export const WORLD_DRESS: Readonly<Record<string, CutId>> = { fairy: 'cut-pink', forest: 'cut-mint', sea: 'cut-blue', sweet: 'cut-peach', sky: 'cut-lavender' };
export const ALL_WORLDS_DRESS: CutId = 'cut-yellow';
/** Whether `id` is a dress a world gives (WORLD_DRESS, ALL_WORLDS_DRESS). */
export const isWorldDress = (id: unknown): boolean => id === ALL_WORLDS_DRESS || Object.values(WORLD_DRESS).includes(id as CutId);
/** The world that gives the dress `id` ('all' - all five: ALL_WORLDS_DRESS); null - not a world's dress. */
export function dressWorld(id: string): string | null {
  if (id === ALL_WORLDS_DRESS) return 'all';
  return Object.keys(WORLD_DRESS).find((w) => WORLD_DRESS[w] === id) ?? null;
}
/** The finds found (all worlds' `found`) the shoes with a bow come for. */
export const BOW_FINDS = 10;
/** The blue or red stars solved (`wardrobe.gold`, the field keeps its name: the golden stars of before count, counted from step 1в on) the winged shoes come for (the lead 2026-12-10: 3). */
export const WINGED_GOLD = 3;

type Rights = Pick<Save, 'wardrobe' | 'worlds'>;
/**
 * What her progress has earned, in the order it is given: a world's dress for the world passed, the yellow one for
 * all five, the bow for BOW_FINDS finds, the bow for the first crop of the glade too (in place of the gone boots),
 * the winged shoes for WINGED_GOLD stars of blue or red colour solved. Nothing before the wardrobe stands at home (`wardrobe.closet`).
 */
export function earned(s: Rights): string[] {
  const w = ours(s);
  if (!w?.closet) return [];
  const worlds = s.worlds ?? {}, passed = (id: string) => worlds[id]?.final === true;
  const out: string[] = Object.keys(WORLD_DRESS).filter(passed).map((id) => WORLD_DRESS[id]);
  if (Object.keys(WORLD_DRESS).every(passed)) out.push(ALL_WORLDS_DRESS);
  const finds = Object.values(worlds).reduce((n, ws) => n + (Array.isArray(ws?.found) ? ws.found.length : 0), 0);
  const first = (worlds.glade as { first?: unknown } | undefined)?.first;
  if (finds >= BOW_FINDS || (first && typeof first === 'object' && Object.keys(first).length > 0)) out.push('bow');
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

/** A blue or a red star solved (src/game/mystery-stars.ts; before A5a a golden one): one more towards the winged shoes. */
export function countGold(s: Save): void {
  write(s, { gold: (ours(s)?.gold ?? 0) + 1 });
}

/** The news the cat tells at the glade, taken: 'dress' if a dress came among them, 'shoes' if only shoes, null - none. */
export function takeNews(s: Save): 'dress' | 'shoes' | null {
  const all = ours(s)?.news ?? [], news = all.filter(isWear);   // the gone boots are no news
  if (!all.length) return null;
  const w = ours(s)!;
  const { news: _, ...rest } = w;
  s.wardrobe = { ...rest, v: 1 };
  if (!news.length) return null;
  return news.some(isCut) ? 'dress' : 'shoes';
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
  autumn: ['season-wellies'],
};
/**
 * The two coats no longer offered (the jacket and the raincoat did not sit on her dress; the lead 2026-12-16): no tile
 * in the shop and no gift, but one already hers keeps its tile and is worn. Their parts stay in season.glb - to bring
 * them back, empty this list, give the raincoat back to FIRST_SET and the jacket its price.
 */
export const HIDDEN_WEAR: readonly SeasonWearId[] = ['season-jacket', 'season-raincoat'];
/** The things of `season` the shop shows: all but a hidden coat she has not got. */
export const shownWear = (s: Pick<Save, 'wardrobe'>, season: 'winter' | 'autumn'): SeasonWearId[] =>
  SEASON_WEAR[season].filter((id) => !HIDDEN_WEAR.includes(id) || hasWear(s, id));
/** The season things sold in the shop, stars (the customer 2026-12-11: «цены сезонных вещей - ок»); the rest are gifts. */
export const SEASON_PRICE: Readonly<Partial<Record<SeasonWearId, number>>> = {
  'season-mittens': 15, 'season-umbrella': 20,
};

/** Whether a head thing she wears quarrels with the winter hat (./hat-rivals.ts). */
export const hatBlocked = (head: string | null | undefined): boolean => typeof head === 'string' && HAT_RIVALS.has(head);

/**
 * What she wears in a place of `season`: her things of that season but those taken off in the shop (`wardrobe.off`)
 * and the hat while a head thing that quarrels with it is worn (`head`, her chosen one unless the shop tries another on;
 * the lead 2026-12-16: what she chose herself is the more); none in spring, in summer or with no season. Reads the save only.
 */
export function seasonWear(s: Pick<Save, 'wardrobe'> & Partial<Pick<Save, 'gear'>>, season: Season | null, head: string | null | undefined = s.gear?.head): SeasonWearId[] {
  if (season !== 'winter' && season !== 'autumn') return [];
  const off = ours(s)?.off ?? [];
  return SEASON_WEAR[season].filter((id) => hasWear(s, id) && !off.includes(id) && !(id === 'season-hat' && hatBlocked(head)));
}

/** The things of `season` she is given first, and their words on the card (shop_parents_get / shop_dad_get). */
export const firstSetLeft = (s: Pick<Save, 'wardrobe'>, season: Season | null): SeasonWearId[] =>
  season === 'winter' || season === 'autumn' ? FIRST_SET[season].filter((id) => !hasWear(s, id)) : [];

/**
 * Gives the first set of `season` (the things of it she has not yet); returns what was given - nothing a second time.
 * The father's autumn gift is the rubber boots in place of the raincoat; she who has the raincoat gets the boots too
 * (they are not sold any more), once: giveWear never gives a thing twice.
 */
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
let seasonSave: (Pick<Save, 'wardrobe'> & Partial<Pick<Save, 'gear'>>) | null = null;

/**
 * Binds the season wear to the game (src/main.ts, once her model is made): `put` puts the things on her model
 * (src/game/hero.ts wearSeason, by their names without `season-`). The old heroine binds nothing.
 */
export function bindSeasonWear(save: Pick<Save, 'wardrobe' | 'gear'>, put: (things: readonly string[]) => Promise<unknown>): void {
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
